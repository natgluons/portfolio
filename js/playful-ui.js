document.addEventListener('DOMContentLoaded', () => {
  const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  const isExperiencePage = document.body.classList.contains('page-workexperience');
  const mascotVariationKey = 'mascot-variation-triggered-at';
  const mascotImages = Array.from(document.querySelectorAll('.mascot-companion img, .why-me-mascot, .fact-widget__mascot'));
  const mascotBaseSources = new Map(mascotImages.map((image) => [image, image.getAttribute('src')]));
  let mascotVariationTimer = 0;
  let mascotVariationExpiresAt = 0;

  const showMascotVariation = (triggeredAt = Date.now()) => {
    if (!Number.isFinite(triggeredAt)) return;
    const remaining = 1000 - (Date.now() - triggeredAt);
    if (remaining <= 0) return;

    window.clearTimeout(mascotVariationTimer);
    mascotVariationExpiresAt = triggeredAt + 1000;
    mascotImages.forEach((image) => {
      image.src = 'assets/icons/shared/mascot_nobg_variation.png';
    });
    mascotVariationTimer = window.setTimeout(() => {
      mascotImages.forEach((image) => {
        image.src = mascotBaseSources.get(image);
      });
      mascotVariationExpiresAt = 0;
    }, remaining);
  };

  const resetExpiredMascotVariation = () => {
    if (!mascotVariationExpiresAt || Date.now() < mascotVariationExpiresAt) return;
    window.clearTimeout(mascotVariationTimer);
    mascotImages.forEach((image) => {
      image.src = mascotBaseSources.get(image);
    });
    mascotVariationExpiresAt = 0;
  };

  const triggerMascotVariation = () => {
    const triggeredAt = Date.now();
    showMascotVariation(triggeredAt);
    localStorage.setItem(mascotVariationKey, String(triggeredAt));
  };

  const previousMascotVariation = Number(localStorage.getItem(mascotVariationKey));
  if (Number.isFinite(previousMascotVariation)) showMascotVariation(previousMascotVariation);
  window.addEventListener('storage', (event) => {
    if (event.key === mascotVariationKey && event.newValue) {
      showMascotVariation(Number(event.newValue));
    }
  });
  window.addEventListener('focus', resetExpiredMascotVariation);
  document.addEventListener('visibilitychange', resetExpiredMascotVariation);

  // Quest Log mascot: light up & radiate extra stars outward on click
  const whyMeMascotButton = document.querySelector('.why-me-mascot-button');
  if (whyMeMascotButton) {
    const whyMeGrid = whyMeMascotButton.closest('.why-me-grid');
    let glowTimer = 0;
    const starGlyphs = ['✦', '✧', '✦', '⋆', '✦', '✧'];
    const starColors = ['#ffd68f', '#c997ff', '#f595ca', '#fff0c4', '#9be2f8'];

    const burstMascotStars = () => {
      window.clearTimeout(glowTimer);
      whyMeMascotButton.classList.remove('is-sparkling');
      void whyMeMascotButton.offsetWidth;
      whyMeMascotButton.classList.add('is-sparkling');
      whyMeGrid?.classList.add('is-mascot-lit');

      glowTimer = window.setTimeout(() => {
        whyMeMascotButton.classList.remove('is-sparkling');
        whyMeGrid?.classList.remove('is-mascot-lit');
      }, 980);

      if (reduceMotion) return;

      const count = 12;
      for (let i = 0; i < count; i += 1) {
        const star = document.createElement('span');
        star.className = 'mascot-star-burst';
        star.setAttribute('aria-hidden', 'true');
        star.textContent = starGlyphs[i % starGlyphs.length];

        const baseAngle = (Math.PI * 2 * i) / count;
        const angle = baseAngle + (Math.random() - 0.5) * 0.35;
        const distance = 52 + Math.random() * 58;
        const dx = Math.cos(angle) * distance;
        const dy = Math.sin(angle) * distance;
        const rot = (Math.random() > 0.5 ? 1 : -1) * (40 + Math.random() * 75);
        const size = (0.72 + Math.random() * 0.72).toFixed(2);
        const dur = Math.round(780 + Math.random() * 340);
        const delay = Math.round(Math.random() * 90);

        star.style.setProperty('--dx', `${dx.toFixed(1)}px`);
        star.style.setProperty('--dy', `${dy.toFixed(1)}px`);
        star.style.setProperty('--rot', `${rot.toFixed(0)}deg`);
        star.style.setProperty('--star-size', `${size}rem`);
        star.style.setProperty('--star-color', starColors[i % starColors.length]);
        star.style.setProperty('--star-dur', `${dur}ms`);
        star.style.setProperty('--star-delay', `${delay}ms`);

        star.addEventListener('animationend', () => star.remove(), { once: true });
        whyMeMascotButton.appendChild(star);
      }
    };

    whyMeMascotButton.addEventListener('click', () => {
      triggerMascotVariation();
      burstMascotStars();
    });
  }

  document.querySelectorAll('.services-heading, .container, .timeline-item, .carousel-item').forEach((element) => {
    if (isExperiencePage && (element.matches('#workexperience > .container') || element.matches('.timeline-item'))) {
      return;
    }
    element.classList.add('reveal-ready');
  });

  if (!reduceMotion && 'IntersectionObserver' in window) {
    const observer = new IntersectionObserver((entries) => {
      entries.forEach((entry) => {
        if (entry.isIntersecting) {
          entry.target.classList.add('is-revealed');
          observer.unobserve(entry.target);
        }
      });
    }, { threshold: 0.01, rootMargin: '0px 0px -32px' });
    document.querySelectorAll('.reveal-ready').forEach((element) => observer.observe(element));
  } else {
    document.querySelectorAll('.reveal-ready').forEach((element) => element.classList.add('is-revealed'));
  }

  const timelineTexts = isExperiencePage
    ? Array.from(document.querySelectorAll('#workexperience .timeline .expand-content'))
    : [];

  if (timelineTexts.length) {
    if (!reduceMotion && 'IntersectionObserver' in window) {
      const textObserver = new IntersectionObserver((entries) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting) {
            entry.target.classList.add('is-text-revealed');
            textObserver.unobserve(entry.target);
          }
        });
      }, { threshold: 0.05, rootMargin: '0px 0px -24px' });
      timelineTexts.forEach((element) => {
        element.classList.add('text-reveal-ready');
        textObserver.observe(element);
      });
    } else {
      timelineTexts.forEach((element) => element.classList.add('is-text-revealed'));
    }
  }

  // Interactive Fun Facts Card (Home Hero)
  const factWidget = document.querySelector('.fact-widget');
  if (factWidget) {
    const factText = factWidget.querySelector('[data-fact-text]');
    const factTrigger = factWidget.querySelector('[data-fact-trigger]');
    const factBtnLabel = factWidget.querySelector('[data-fact-btn-label]');

    const funFacts = [
      "I once worked with NASA-affiliated researchers to figure out how Mars got its moons.",
      "I spent part of my master's degree simulating how asteroids would break.",
      "My Master's was a 1-year program from Imperial College London.",
      "My husband and I co-founded Vowfable, a digital wedding invitation platform.",
      "I love writing stories, playing games, and lifting weights.",
      "I think games are one of the coolest ways to tell a story.",
      "I got a fully funded LPDP scholarship to study at Imperial College London.",
      "I studied how fraudsters connect with each other using graphs.",
      "I won a Best Paper award for research on AI and fraud detection.",
      "I once made it to the semifinals of an AI hackathon hosted by Bank Indonesia.",
      "I made a little capybara pet game because, well, capybaras.",
      "I think more websites should feel like games.",
      "I have a habit of turning random shower thoughts into coding projects.",
      "I have a soft spot for tiny, round, ridiculously cute game characters.",
      "I love trying new tools and seeing what weird things I can make.",
      "I think even serious technology can be a little silly.",
      "I love making complicated things feel simple.",
      "I think the best projects start with 'what if we tried...?'",
      "I love creating little worlds, whether through code, games, or stories.",
      "I believe a little curiosity can take you to some pretty unexpected places.",
      "I've worked with satellite data to learn more about Earth's climate and atmosphere.",
      "I once wrote a research paper on economics and finance, and made both to the Top 10 finalists.",
      "I love games filled with adorable little creatures like Palworld and Aniimo.",
      "I love exploring mysterious worlds full of creatures like in Subnautica.",
      "I think crows are ridiculously cute. They're basically silly flying furballs.",
      "If a game lets me befriend/collect creatures, I'm going to play it."
    ];

    let deck = [];
    let previousMessage = '';
    let updateTimer = 0;

    const refillDeck = () => {
      deck = [...funFacts];
      for (let i = deck.length - 1; i > 0; i -= 1) {
        const j = Math.floor(Math.random() * (i + 1));
        [deck[i], deck[j]] = [deck[j], deck[i]];
      }
      if (deck[deck.length - 1] === previousMessage && deck.length > 1) {
        [deck[0], deck[deck.length - 1]] = [deck[deck.length - 1], deck[0]];
      }
    };

    const showNextFact = () => {
      if (!deck.length) {
        refillDeck();
      }
      const nextMessage = deck.pop();
      previousMessage = nextMessage;
      triggerMascotVariation();

      window.clearTimeout(updateTimer);
      factWidget.classList.add('is-updating');

      updateTimer = window.setTimeout(() => {
        if (factText) factText.textContent = nextMessage;
        if (factBtnLabel) factBtnLabel.textContent = 'Next fun fact';
        factWidget.classList.add('has-fact');
        factWidget.classList.remove('is-updating');
      }, reduceMotion ? 0 : 150);
    };

    if (factTrigger) {
      factTrigger.addEventListener('click', showNextFact);
    }
  }

  document.querySelectorAll('.carousel-item').forEach((item, index) => {
    item.style.setProperty('--card-accent-index', index % 4);
    const heading = item.querySelector('h3');
    if (heading && !heading.querySelector('.project-number')) {
      const badge = document.createElement('span');
      badge.className = 'project-number';
      badge.textContent = `QUEST ${String(index + 1).padStart(2, '0')}`;
      heading.before(badge);
    }
  });
});
