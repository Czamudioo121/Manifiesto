// Entradas de los títulos: el número (01, 02…), {Estilo}, "Nuestro manifiesto", los demás títulos y sus subtítulos.
// Se carga antes que las animaciones de cada página: titulos.fin(elemento) les dice cuándo puede entrar el contenido.
(() => {
  if (!window.gsap || matchMedia('(prefers-reduced-motion: reduce)').matches) return;

  // Cambia el texto por letras sueltas (cada palabra se mantiene unida) y permite dejarlo como estaba.
  function separar(el) {
    const cambios = [], letras = [];
    const recorrido = document.createTreeWalker(el, NodeFilter.SHOW_TEXT);
    while (recorrido.nextNode()) if (recorrido.currentNode.textContent.trim()) cambios.push([recorrido.currentNode]);
    cambios.forEach(cambio => {
      const envoltura = document.createElement('span');
      cambio[0].textContent.split(/(\s+)|(?<=-)/).filter(Boolean).forEach(texto => {
        if (!texto.trim()) return envoltura.append(texto);
        const palabra = document.createElement('span');
        palabra.style.cssText = 'display:inline-block;white-space:nowrap';
        for (const letra of texto) {
          const span = document.createElement('span');
          span.style.display = 'inline-block';
          span.textContent = letra;
          palabra.append(span);
          letras.push(span);
        }
        envoltura.append(palabra);
      });
      cambio[0].replaceWith(envoltura);
      cambio.push(envoltura);
    });
    return { letras, restaurar: () => cambios.forEach(([texto, envoltura]) => envoltura.replaceWith(texto)) };
  }

  // Número: cada cifra se desliza hacia arriba desde su línea base, una tras otra.
  const numero = document.querySelector('.ps-numero');
  if (numero) {
    const { letras, restaurar } = separar(numero);
    // El recorte avanza junto con el movimiento, por eso la cifra parece salir de una ranura.
    gsap.fromTo(letras,
      { yPercent: 110, clipPath: 'inset(0% -10% 110% -10%)' },
      {
        yPercent: 0, clipPath: 'inset(0% -10% 0% -10%)',
        duration: 1.1, delay: .2, stagger: .16, ease: 'power3.inOut', onComplete: restaurar
      });
  }

  // {Estilo}: las llaves aparecen juntas, se abren como código y la palabra sale de en medio.
  const estilo = document.querySelector('.es-titulo .ps-grande');
  if (estilo) {
    estilo.style.opacity = 0;
    document.fonts.ready.then(() => {
      const { letras, restaurar } = separar(estilo);
      const abre = letras[0], cierra = letras[letras.length - 1], dentro = letras.slice(1, -1);
      const medio = (cierra.getBoundingClientRect().left - abre.getBoundingClientRect().left) / 2;
      estilo.style.removeProperty('opacity');
      gsap.timeline({ delay: .4, onComplete: restaurar })
        .from([abre, cierra], { scale: 0, duration: .4, ease: 'back.out(3)' }, 0)
        .from(abre, { x: medio, duration: .7, ease: 'back.out(1.6)' }, .45)
        .from(cierra, { x: -medio, duration: .7, ease: 'back.out(1.6)' }, .45)
        .from(dentro, {
          scale: 0, opacity: 0, duration: .45, ease: 'back.out(2)', stagger: { each: .05, from: 'center' }
        }, .55);
    });
  }

  // "Nuestro manifiesto" es una imagen escrita a mano: se descubre de izquierda a derecha.
  const escrito = document.querySelector('.nm-img-titulo img');
  if (escrito) {
    gsap.fromTo(escrito, { clipPath: 'inset(-10% 100% -10% 0%)' }, {
      clipPath: 'inset(-10% 0% -10% 0%)', duration: 1.5, delay: .6, ease: 'sine.inOut', clearProps: 'clipPath'
    });
  }

  // Las letras suben y se aclaran en ola.
  function ola(partes, vars) {
    const cortes = partes.map(separar);
    return gsap.from(cortes.flatMap(corte => corte.letras), {
      opacity: 0, y: '.45em', duration: .6, ease: 'back.out(1.6)', ...vars,
      onComplete: () => cortes.forEach(corte => corte.restaurar())
    });
  }

  // Título principal: número, título, subtítulo. El contenido empieza cuando el último ya se lee.
  const comienzo = gsap.globalTimeline.time();
  const titulo = numero?.closest('h1');
  const finales = new Map();
  let turno = 0;
  if (titulo) {
    const seccion = titulo.closest('section');
    const texto = [...titulo.querySelectorAll('.ps-nuestra, .ps-grande')];
    let fin = 1.6;
    if (!estilo && texto.length) ola(texto, { delay: .5, stagger: { amount: .45 } });
    if (escrito) fin = 2;
    const subtitulo = seccion.querySelector('.ts-sub, .ps-somos');
    if (subtitulo) {
      ola([subtitulo], { delay: 1.2, stagger: { amount: Math.min(.5, subtitulo.textContent.length * .03) } });
      fin = 2.1;
    }
    const pestanas = seccion.querySelectorAll('.ps-pestana');
    if (pestanas.length) {
      gsap.from(pestanas, {
        opacity: 0, y: 12, duration: .5, delay: 1.45, stagger: .08, ease: 'power3.out', clearProps: 'opacity,transform'
      });
    }
    finales.set(seccion, { fin: () => comienzo + fin });
    turno = comienzo + fin + 1;
  }

  // Los títulos de más abajo entran al verse en pantalla.
  document.querySelectorAll('.pn-titulo, .cm-titulo').forEach(otro => {
    const entrada = ola([otro], { stagger: { amount: .5 }, paused: true });
    let final = 0;
    function lanzar() {
      if (final) return;
      // Si se asoma al cargar la página, deja pasar primero la sección de arriba.
      const ahora = gsap.globalTimeline.time();
      const inicio = Math.max(ahora, turno);
      final = inicio + .9;
      observador.disconnect();
      entrada.delay(inicio - ahora).restart(true);
    }
    const observador = new IntersectionObserver(([registro]) => { if (registro.isIntersecting) lanzar(); }, { threshold: .4 });
    observador.observe(otro);
    finales.set(otro.closest('section'), { fin() {
      const caja = otro.getBoundingClientRect();
      if (caja.bottom > 0 && caja.top < innerHeight) lanzar();
      return final;   // 0 si el título quedó fuera de pantalla: el contenido no espera
    } });
  });

  window.titulos = { separar, fin: el => finales.get(el?.closest('section'))?.fin() ?? 0 };
})();
