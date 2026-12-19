'use strict';
(() => {
  const photos = window.HYPE_PHOTOS;
  if (!Array.isArray(photos)) return;
  const curatedIds = ['b02','q05','p03','m08','q01','r01','f03','e02','p08','h16','s03','u01'];
  const byId = new Map(photos.map(photo => [photo.id, photo]));
  const gallery = document.getElementById('gallery');
  const filters = [...document.querySelectorAll('[data-filter]')];
  const count = document.getElementById('gallery-count');
  const progress = document.getElementById('gallery-progress');
  const more = document.getElementById('load-more');
  const lightbox = document.getElementById('lightbox');
  const fullImage = document.getElementById('lightbox-image');
  const loading = document.getElementById('lightbox-loading');
  const previous = document.getElementById('lightbox-prev');
  const next = document.getElementById('lightbox-next');
  const menuToggle = document.querySelector('.menu-toggle');
  const menu = document.getElementById('mobile-menu');
  let activeFilter = 'seleccion';
  let limit = 12;
  let filtered = [];
  let lightboxPhotos = [];
  let activePhotoIndex = 0;
  let returnFocus = null;
  let toastTimer;
  const carouselControls = document.getElementById('selection-controls');
  const carouselPlay = document.getElementById('selection-play');
  const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
  let carouselPlaying = !reducedMotion.matches;
  let carouselVisible = false;
  let carouselDragging = false;

  function syncCarousel() {
    carouselControls.hidden = activeFilter !== 'seleccion';
    carouselPlay.textContent = carouselPlaying ? 'Pausar animación' : 'Reproducir animación';
    carouselPlay.setAttribute('aria-label',carouselPlay.textContent);
    const focused = document.activeElement?.matches('button') && gallery.contains(document.activeElement);
    const running = activeFilter === 'seleccion' && carouselPlaying && carouselVisible && !focused && !carouselDragging && !document.hidden && !lightbox.open && menu.hidden;
    gallery.classList.toggle('is-paused',!running);
  }

  carouselPlay.addEventListener('click', () => { carouselPlaying = !carouselPlaying; syncCarousel(); });
  gallery.addEventListener('focusin',syncCarousel);
  gallery.addEventListener('focusout',() => requestAnimationFrame(syncCarousel));
  gallery.addEventListener('pointerdown',() => { carouselDragging = true; syncCarousel(); });
  ['pointerup','pointercancel'].forEach(type => window.addEventListener(type,() => {
    if (carouselDragging) { carouselDragging = false; syncCarousel(); }
  }));
  document.addEventListener('visibilitychange',syncCarousel);
  reducedMotion.addEventListener('change',event => { if (event.matches) carouselPlaying = false; syncCarousel(); });
  if ('IntersectionObserver' in window) {
    new IntersectionObserver(entries => {
      carouselVisible = entries[0].isIntersecting;
      syncCarousel();
    },{threshold:0}).observe(gallery);
  } else { carouselVisible = true; }

  const aboutPortraits = Array.isArray(window.HYPE_ABOUT_PORTRAITS) ? window.HYPE_ABOUT_PORTRAITS : [];
  for (const portrait of aboutPortraits) if (!byId.has(portrait.id)) byId.set(portrait.id,portrait);
  function setupAboutPortraits() {
    if (aboutPortraits.length < 2) return;
    const region = document.getElementById('about-portraits');
    const trigger = region.querySelector('.about-photo');
    const frame = trigger.querySelector('.about-photo-frame');
    const caption = document.getElementById('about-portrait-caption');
    const play = document.getElementById('about-portrait-play');
    let index = 0;
    let playing = !reducedMotion.matches;
    let explicitPlay = false;
    let visible = !('IntersectionObserver' in window);
    let busy = false;
    let first = true;
    let timer;
    let queuedPortrait;

    function prepare(img, photo) {
      img.width = photo.width;
      img.height = photo.height;
      img.alt = photo.alt;
      img.decoding = 'async';
      img.style.objectPosition = '50% ' + photo.position;
      img.sizes = '(max-width: 760px) 90vw, 45vw';
      img.srcset = `${photo.thumbnail} ${photo.thumbnailWidth}w, ${photo.src} ${photo.displayWidth}w`;
      img.src = photo.src;
    }
    function identify(photo) {
      trigger.dataset.photo = photo.id;
      trigger.dataset.aboutPortrait = 'true';
      trigger.setAttribute('aria-label', `Ampliar: ${photo.alt}`);
      caption.textContent = `RETRATOS · ANGELO HYPE · ${index + 1} / ${aboutPortraits.length}`;
    }
    function canPlay() {
      return playing && (explicitPlay || !reducedMotion.matches) && visible && !document.hidden && !trigger.matches(':focus-visible') && !lightbox.open && menu.hidden;
    }
    function sync() {
      clearTimeout(timer);
      play.textContent = playing ? 'Pausar' : 'Reproducir';
      play.setAttribute('aria-label', playing ? 'Pausar rotación de retratos' : 'Reproducir rotación de retratos');
      if (!busy && canPlay()) {
        const nextIndex = (index + 1) % aboutPortraits.length;
        if (queuedPortrait?.index !== nextIndex) queuedPortrait = queuePortrait(nextIndex);
        timer = setTimeout(() => change(1,true), first ? 650 : 1450);
      }
    }
    function loadPortrait(img, photo) {
      // Use image load, not decode(): WebKit may reject decode() while srcset settles.
      return new Promise(resolve => {
        const timeout = setTimeout(() => done(false),6500);
        function done(ok) {
          clearTimeout(timeout);
          img.onload = img.onerror = null;
          resolve(ok);
        }
        img.onload = () => done(true);
        img.onerror = () => done(false);
        prepare(img,photo);
        if (img.complete && img.naturalWidth > 0) done(true);
      });
    }
    function queuePortrait(index) {
      const img = new Image();
      return {index,img,ready:loadPortrait(img,aboutPortraits[index])};
    }
    async function change(direction, automatic = false) {
      if (busy || (automatic && !canPlay())) return;
      busy = true;
      clearTimeout(timer);
      const nextIndex = (index + direction + aboutPortraits.length) % aboutPortraits.length;
      const photo = aboutPortraits[nextIndex];
      const outgoing = frame.querySelector('img');
      const pending = queuedPortrait?.index === nextIndex ? queuedPortrait : queuePortrait(nextIndex);
      if (pending === queuedPortrait) queuedPortrait = undefined;
      const incoming = pending.img;
      try {
        if (!(await pending.ready) || (automatic && !canPlay())) return;
        const animate = !reducedMotion.matches || explicitPlay;
        if (animate) {
          incoming.classList.add('portrait-enter');
          outgoing.classList.add('portrait-exit');
        }
        frame.append(incoming);
        first = false;
        index = nextIndex;
        outgoing.setAttribute('aria-hidden','true');
        identify(photo);
        if (animate) await new Promise(resolve => {
          const timeout = setTimeout(resolve,800);
          incoming.addEventListener('animationend',() => { clearTimeout(timeout); resolve(); },{once:true});
        });
        outgoing.remove();
        incoming.classList.remove('portrait-enter');
      } finally {
        busy = false;
        sync();
      }
    }

    prepare(frame.querySelector('img'),aboutPortraits[0]);
    identify(aboutPortraits[0]);
    region.querySelector('.about-portrait-controls').hidden = false;
    document.getElementById('about-portrait-prev').addEventListener('click',() => change(-1));
    document.getElementById('about-portrait-next').addEventListener('click',() => change(1));
    play.addEventListener('click',() => {
      playing = !playing;
      explicitPlay = playing;
      sync();
      if (playing) change(1,true);
    });
    for (const event of ['focusin','focusout']) trigger.addEventListener(event,() => requestAnimationFrame(sync));
    document.addEventListener('visibilitychange',sync);
    lightbox.addEventListener('close',sync);
    reducedMotion.addEventListener('change',event => { if (event.matches) { playing = false; explicitPlay = false; } sync(); });
    if ('IntersectionObserver' in window) new IntersectionObserver(([entry]) => {visible = entry.isIntersecting; sync();},{threshold:0}).observe(trigger);
    sync();
  }
  setupAboutPortraits();

  function inCategory(photo, category) {
    return photo.category === category || photo.categories?.includes(category);
  }
  filters.forEach(button => {
    const category = button.dataset.filter;
    const total = button.querySelector('span');
    if (total) total.textContent = category === 'todo' ? photos.length : photos.filter(photo => inCategory(photo,category)).length;
  });

  function photoElement(photo) {
    const figure = document.createElement('figure');
    figure.className = 'gallery-card';
    const button = document.createElement('button');
    button.type = 'button';
    button.dataset.photo = photo.id;
    button.setAttribute('aria-label', `Ampliar: ${photo.alt}`);
    const image = document.createElement('img');
    image.src = photo.thumbnail;
    image.srcset = `${photo.thumbnail} ${photo.thumbnailWidth}w, ${photo.src} ${photo.displayWidth}w`;
    image.sizes = activeFilter === 'seleccion' ? '30vw' : '(max-width: 760px) calc((100vw - 56px) / 2), (max-width: 1600px) 30vw, 32vw';
    image.width = photo.width;
    image.height = photo.height;
    image.alt = photo.alt;
    image.loading = 'lazy';
    image.decoding = 'async';
    const plus = document.createElement('span');
    plus.className = 'photo-open';
    plus.setAttribute('aria-hidden','true');
    plus.textContent = '+';
    const caption = document.createElement('span');
    caption.className = 'gallery-caption';
    caption.setAttribute('aria-hidden','true');
    const label = document.createElement('span');
    label.textContent = photo.label;
    const instruction = document.createElement('span');
    instruction.textContent = 'Ver fotografía';
    caption.append(label,instruction);
    button.append(image,plus,caption);
    figure.append(button);
    return figure;
  }

  function selectionRows() {
    const fragment = document.createDocumentFragment();
    const rowSize = Math.ceil(filtered.length / 3);
    for (let index = 0; index < 3; index++) {
      const row = document.createElement('div');
      row.className = 'selection-row';
      row.dataset.direction = index === 1 ? 'left' : 'right';
      row.setAttribute('role','group');
      row.setAttribute('aria-label',`Fila ${index+1}, movimiento hacia la ${index === 1 ? 'izquierda' : 'derecha'}`);
      const track = document.createElement('div');
      track.className = 'selection-track';
      const set = document.createElement('div');
      set.className = 'selection-set';
      filtered.slice(index*rowSize,(index+1)*rowSize).forEach(photo => set.append(photoElement(photo)));
      const copy = set.cloneNode(true);
      copy.setAttribute('aria-hidden','true');
      copy.querySelectorAll('button').forEach(button => button.tabIndex = -1);
      copy.querySelectorAll('img').forEach(image => image.alt = '');
      track.append(set,copy);
      row.append(track);
      fragment.append(row);
    }
    return fragment;
  }

  function renderGallery(append = false) {
    filtered = activeFilter === 'seleccion' ? curatedIds.map(id => byId.get(id)).filter(Boolean) : photos.filter(photo => activeFilter === 'todo' || inCategory(photo,activeFilter));
    const selection = activeFilter === 'seleccion';
    gallery.classList.toggle('is-carousel',selection);
    gallery.setAttribute('role','region');
    gallery.setAttribute('aria-label',selection ? 'Selección de fotografías en tres filas animadas' : 'Galería de fotografías');
    if (selection) gallery.setAttribute('aria-roledescription','carrusel'); else gallery.removeAttribute('aria-roledescription');
    const start = append ? gallery.children.length : 0;
    if (!append) gallery.replaceChildren();
    if (selection) {
      gallery.append(selectionRows());
    } else {
      const fragment = document.createDocumentFragment();
      filtered.slice(start,limit).forEach(photo => fragment.append(photoElement(photo)));
      gallery.append(fragment);
    }
    count.textContent = `${filtered.length} fotografías`;
    progress.textContent = selection ? 'Una selección del portafolio. Explora las categorías para ver más.' : `${Math.min(limit,filtered.length)} de ${filtered.length} fotografías`;
    more.hidden = limit >= filtered.length;
    filters.forEach(button => button.setAttribute('aria-pressed', String(button.dataset.filter === activeFilter)));
    if (!append) gallery.scrollTo({left:0,behavior:'instant'});
    syncCarousel();
  }

  function setFilter(value, updateUrl = true) {
    if (!filters.some(button => button.dataset.filter === value)) value = 'seleccion';
    activeFilter = value;
    limit = 12;
    renderGallery();
    if (updateUrl) {
      const url = new URL(location.href);
      if (value === 'seleccion') url.searchParams.delete('categoria'); else url.searchParams.set('categoria',value);
      url.searchParams.delete('foto');
      history.replaceState(null,'',url);
    }
  }
  filters.forEach(button => button.addEventListener('click', () => setFilter(button.dataset.filter)));
  more.addEventListener('click', () => {
    limit += 12;
    renderGallery(true);
    if (more.hidden) gallery.lastElementChild?.querySelector('button')?.focus({preventScroll:true});
  });

  function setPhotoUrl(id) {
    const url = new URL(location.href);
    if (id) url.searchParams.set('foto',id); else url.searchParams.delete('foto');
    history.replaceState(null,'',url);
  }

  function showPhoto() {
    const photo = lightboxPhotos[activePhotoIndex];
    if (!photo) return;
    fullImage.classList.add('is-loading');
    loading.hidden = false;
    loading.textContent = 'Cargando fotografía…';
    fullImage.alt = photo.alt;
    fullImage.src = photo.src;
    document.getElementById('lightbox-title').textContent = photo.label;
    document.getElementById('lightbox-position').textContent = `${activePhotoIndex+1} / ${lightboxPhotos.length}`;
    previous.disabled = activePhotoIndex === 0;
    next.disabled = activePhotoIndex === lightboxPhotos.length-1;
    setPhotoUrl(photo.id);
    const preload = lightboxPhotos[activePhotoIndex+1];
    if (preload) { const image = new Image(); image.src = preload.src; }
  }
  fullImage.addEventListener('load', () => { fullImage.classList.remove('is-loading'); loading.hidden = true; });
  fullImage.addEventListener('error', () => { fullImage.classList.remove('is-loading'); loading.hidden = false; loading.textContent = 'No se pudo cargar la fotografía. Intenta de nuevo.'; });

  function openPhoto(id, trigger = null, useGallery = false, collection = null, useAbout = false) {
    if (!byId.has(id)) return;
    const collectionPhotos = collection ? photos.filter(photo => photo.collection === collection) : [];
    lightboxPhotos = useAbout && aboutPortraits.some(photo => photo.id === id) ? aboutPortraits : collectionPhotos.some(photo => photo.id === id) ? collectionPhotos : useGallery && filtered.some(photo => photo.id === id) ? [...filtered] : photos;
    activePhotoIndex = lightboxPhotos.findIndex(photo => photo.id === id);
    returnFocus = trigger || document.activeElement;
    showPhoto();
    if (!lightbox.open) lightbox.showModal();
    document.body.classList.add('modal-open');
    syncCarousel();
  }
  function closePhoto() { if (lightbox.open) lightbox.close(); }
  function changePhoto(direction) {
    const index = activePhotoIndex + direction;
    if (index >= 0 && index < lightboxPhotos.length) { activePhotoIndex = index; showPhoto(); }
  }
  document.addEventListener('click', event => {
    const trigger = event.target.closest('[data-photo]');
    if (trigger) openPhoto(trigger.dataset.photo,trigger,Boolean(trigger.closest('#gallery')),trigger.dataset.collection,Boolean(trigger.dataset.aboutPortrait));
  });
  document.getElementById('lightbox-close').addEventListener('click',closePhoto);
  previous.addEventListener('click',()=>changePhoto(-1));
  next.addEventListener('click',()=>changePhoto(1));
  lightbox.addEventListener('close',()=> {
    document.body.classList.remove('modal-open');
    setPhotoUrl(null);
    returnFocus?.focus({preventScroll:true});
    syncCarousel();
  });
  lightbox.addEventListener('keydown', event => {
    if (event.key === 'ArrowLeft') { event.preventDefault(); changePhoto(-1); }
    if (event.key === 'ArrowRight') { event.preventDefault(); changePhoto(1); }
  });
  let touchStart;
  lightbox.addEventListener('touchstart',event=> { if (event.touches.length===1) touchStart={x:event.touches[0].clientX,y:event.touches[0].clientY}; else touchStart=null; },{passive:true});
  lightbox.addEventListener('touchend',event=> {
    if(!touchStart || !event.changedTouches.length) return;
    const x=event.changedTouches[0].clientX-touchStart.x;
    const y=event.changedTouches[0].clientY-touchStart.y;
    if(Math.abs(x)>65 && Math.abs(x)>Math.abs(y)*1.5) changePhoto(x>0?-1:1);
    touchStart=null;
  },{passive:true});

  function toggleMenu(open) {
    menu.hidden = !open;
    menuToggle.setAttribute('aria-expanded',String(open));
    menuToggle.setAttribute('aria-label',open?'Cerrar menú':'Abrir menú');
    document.body.classList.toggle('menu-open',open);
    if (open) menu.querySelector('a').focus();
    syncCarousel();
  }
  menuToggle.addEventListener('click',()=>toggleMenu(menu.hidden));
  menu.querySelectorAll('a').forEach(link=>link.addEventListener('click',()=>toggleMenu(false)));
  document.querySelectorAll('.site-header a').forEach(link=>link.addEventListener('click',()=>toggleMenu(false)));
  document.addEventListener('keydown',event=> {
    if (event.key==='Escape'&&!menu.hidden) { toggleMenu(false);menuToggle.focus(); }
    if (event.key==='Tab'&&!menu.hidden) {
      const links=[...menu.querySelectorAll('a')];
      if(event.shiftKey&&document.activeElement===links[0]) {event.preventDefault();menuToggle.focus();}
      else if(!event.shiftKey&&document.activeElement===links[links.length-1]) {event.preventDefault();menuToggle.focus();}
      else if(document.activeElement===menuToggle) {event.preventDefault();links[event.shiftKey?links.length-1:0].focus();}
    }
  });
  window.matchMedia('(min-width: 761px)').addEventListener('change',event=> {if(event.matches) toggleMenu(false);});
  function toast(message) {
    const el=document.getElementById('toast');
    clearTimeout(toastTimer);el.textContent=message;el.classList.add('visible');
    toastTimer=setTimeout(()=>el.classList.remove('visible'),3200);
  }
  document.getElementById('copy-email').addEventListener('click',async()=> {
    try { await navigator.clipboard.writeText('esangelohype@gmail.com');toast('Correo copiado'); }
    catch { const range=document.createRange();range.selectNodeContents(document.getElementById('email-link'));const selection=getSelection();selection.removeAllRanges();selection.addRange(range);toast('Selecciona y copia el correo'); }
  });
  const params=new URLSearchParams(location.search);
  setFilter(params.get('categoria')||'seleccion',false);
  if(params.get('foto')) openPhoto(params.get('foto'),null,false,null,['#sobre-mi','#about-portraits'].includes(location.hash) || !photos.some(photo => photo.id === params.get('foto')));
})();
