import { useEffect, useRef } from 'react';
import { ArrowRight } from 'lucide-react';
import Typed from 'typed.js';
import { DishImage } from './DishImage';

const HERO_TYPED_TITLE = 'La table Concentrix, cuisinée chaque matin.';

const HIGHLIGHTS = [
  {
    title: 'Approvisionnement local',
    detail: 'Producteurs partenaires à moins de 120 km',
  },
  {
    title: 'Service continu',
    detail: 'Ouvert du lundi au vendredi, 11h45 – 14h30',
  },
  {
    title: 'Livraison interne',
    detail: 'Plateaux réunion livrés en salle sous 30 min',
  },
  {
    title: 'Cuisine sur site',
    detail: 'Brigade de 12 cuisiniers et pâtisserie maison',
  },
];

export function HeroSection() {
  const typedRef = useRef<HTMLSpanElement | null>(null);

  useEffect(() => {
    const el = typedRef.current;
    if (!el) return;

    if (window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) {
      el.textContent = HERO_TYPED_TITLE;
      return;
    }

    const typed = new Typed(el, {
      strings: [HERO_TYPED_TITLE],
      typeSpeed: 100,
      backSpeed: 100,
      backDelay: 1000,
      loop: true,
    });

    return () => {
      typed.destroy();
    };
  }, []);

  return (
    <section
      id="accueil"
      className="bg-[#07555b] border-b border-white/15"
    >
      <div className="max-w-[1200px] mx-auto px-4 sm:px-6 pt-10 pb-12 lg:pt-14 lg:pb-16">
        <div className="grid grid-cols-1 lg:grid-cols-[minmax(0,1fr)_500px] gap-8 lg:gap-12 items-center">
          {/* Left editorial proposition */}
          <div className="flex flex-col justify-center py-2">
            <div>
              <p className="text-sm font-medium text-blue-100 mb-4">
                Campus Concentrix · Restauration d’entreprise
              </p>
              <h1
                aria-label={HERO_TYPED_TITLE}
                className="animate-title-float relative grid grid-cols-1 font-display font-semibold tracking-tight text-[#ff7a18] bg-[#091c3a]/85 border border-blue-400/25 px-5 py-4 rounded-xl leading-[1.08] mb-5 shadow-xl shadow-slate-950/35"
                style={{
                  fontSize: 'clamp(2.15rem, 3.6vw, 3.25rem)',
                  textWrap: 'balance',
                }}
              >
                <span className="col-start-1 row-start-1 invisible select-none" aria-hidden="true">
                  {HERO_TYPED_TITLE}
                </span>
                <span className="col-start-1 row-start-1" aria-hidden="true">
                  <span ref={typedRef} className="multiple-text" />
                </span>
              </h1>
              <p className="text-base text-blue-50 leading-relaxed max-w-[46ch] mb-8">
                Une cuisine de saison préparée sur place pour les collaborateurs et invités du
                campus : déjeuners à l’assiette et commandes au comptoir.
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-5">
              <a
                href="#la-carte"
                className="inline-flex items-center gap-2 px-5 py-3 min-h-[44px] text-sm font-semibold text-white bg-[#0b2247] hover:bg-[#1e3a8a] border border-blue-400/30 rounded-lg transition-colors duration-150 whitespace-nowrap shrink-0 shadow-lg shadow-slate-950/35"
              >
                <span>Découvrir la carte du jour</span>
                <ArrowRight className="w-4 h-4 shrink-0" aria-hidden="true" />
              </a>
            </div>
          </div>

          {/* Right hero visual */}
          <div className="flex items-center justify-center py-4">
            <DishImage
              src="/src/assets/images/hero_concentrix_dining_1796624746072.jpg"
              alt="Grande salle de restauration du campus Concentrix avec comptoir de cuisine ouverte"
              aspectClass=""
              className="hero-restaurant-image shrink-0"
            />
          </div>
        </div>

        {/* Full-width 4-column service strip below hero split */}
        <div className="mt-10 bg-[#053f44]/85 border border-white/15 rounded-xl p-5 sm:p-6 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6 shadow-lg shadow-slate-950/25">
          {HIGHLIGHTS.map((item) => (
            <div key={item.title} className="flex flex-col gap-1">
              <h2 className="font-sans text-sm font-semibold text-white">{item.title}</h2>
              <p className="text-sm text-teal-100">{item.detail}</p>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}
