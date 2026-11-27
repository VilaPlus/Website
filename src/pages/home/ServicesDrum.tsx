import { ArrowUpRight } from 'lucide-react';
import { useEffect, useRef } from 'react';
import { Link } from 'react-router';
import { Img } from '../../components/ui/Img';
import { useContent } from '../../content/store';
import styles from './ServicesDrum.module.css';

const AUTO_SPEED = 46; // px por segundo (a animação "autoRun" do site original)

/**
 * O slider infinito original (corre sozinho, pausa ao passar o rato, os outros cartões ficam a preto e branco),
 * agora numa curva 3D: dá para arrastar, tem inércia e reage à velocidade do scroll.
 * Sem JS ou com "reduzir movimento" é uma lista normal com scroll horizontal.
 */
export function ServicesDrum() {
  const rootRef = useRef<HTMLDivElement>(null);
  const { home } = useContent();
  const count = home.servicesCards.length;

  useEffect(() => {
    const root = rootRef.current;
    if (!root || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const cards = [...root.querySelectorAll<HTMLLIElement>('li')];
    const n = cards.length;
    root.dataset.active = '1';

    let pitch = 0;
    let radius = 0;
    let halfSpan = 0;
    const measure = () => {
      const vw = root.clientWidth;
      const gap = Math.max(12, vw * 0.012);
      pitch = cards[0].offsetWidth + gap;
      radius = Math.max(620, vw * 1.02);
      root.style.setProperty('--persp', `${Math.max(700, vw * 1.05)}px`);
      halfSpan = (pitch * n) / 2;
    };
    measure();

    let offset = 0;
    let velocity = 0; // arrasto e scroll
    let auto = AUTO_SPEED; // suaviza a pausa no hover
    let hover = false;
    let dragging = false;
    let target: number | null = null; // foco por teclado
    let inView = false;
    let raf = 0;
    let last = 0;

    const render = () => {
      const loop = pitch * n;
      for (let i = 0; i < n; i++) {
        let x = (i * pitch - offset) % loop;
        if (x < -halfSpan) x += loop;
        else if (x > halfSpan) x -= loop;
        const a = x / radius;
        const tx = Math.sin(a) * radius;
        const tz = (1 - Math.cos(a)) * radius;
        cards[i].style.transform = `translate3d(${tx.toFixed(1)}px,0,${tz.toFixed(1)}px) rotateY(${(-a).toFixed(4)}rad)`;
        cards[i].style.visibility = Math.abs(a) > 1.1 ? 'hidden' : '';
      }
    };

    const frame = (time: number) => {
      const dt = Math.min(0.05, (time - last) / 1000 || 0);
      last = time;
      if (target !== null) {
        const diff = target - offset;
        offset += diff * Math.min(1, dt * 8);
        if (Math.abs(diff) < 1) target = null;
      } else if (!dragging) {
        auto += ((hover ? 0 : AUTO_SPEED) - auto) * Math.min(1, dt * 5);
        velocity *= Math.pow(0.04, dt); // inércia
        offset += (auto + velocity) * dt;
      }
      render();
      raf = inView ? requestAnimationFrame(frame) : 0;
    };

    const io = new IntersectionObserver(([e]) => {
      inView = e.isIntersecting;
      if (inView && !raf) {
        last = performance.now();
        raf = requestAnimationFrame(frame);
      }
    });
    io.observe(root);
    render();

    // scroll da página empurra o tambor
    let lastY = window.scrollY;
    const onScroll = () => {
      const dy = window.scrollY - lastY;
      lastY = window.scrollY;
      if (inView && !dragging) velocity = Math.max(-900, Math.min(900, velocity + dy * 2.2));
    };

    // arrastar
    let startX = 0;
    let startOffset = 0;
    let moved = 0;
    let lastX = 0;
    let lastT = 0;
    const onDown = (e: PointerEvent) => {
      if (e.button !== 0) return;
      dragging = true;
      target = null;
      moved = 0;
      velocity = 0;
      startX = lastX = e.clientX;
      lastT = e.timeStamp;
      startOffset = offset;
    };
    const onMove = (e: PointerEvent) => {
      if (!dragging) return;
      const dx = e.clientX - startX;
      moved = Math.max(moved, Math.abs(dx));
      if (moved > 6 && !root.hasPointerCapture(e.pointerId)) {
        root.setPointerCapture(e.pointerId);
        root.dataset.dragging = '1';
      }
      offset = startOffset - dx;
      const dt = Math.max(1, e.timeStamp - lastT);
      velocity = velocity * 0.6 + ((lastX - e.clientX) / dt) * 1000 * 0.4;
      lastX = e.clientX;
      lastT = e.timeStamp;
    };
    const onUp = () => {
      dragging = false;
      velocity = Math.max(-2600, Math.min(2600, velocity));
      delete root.dataset.dragging;
    };
    const onClick = (e: MouseEvent) => {
      if (moved > 6) {
        e.preventDefault();
        e.stopPropagation();
      }
      moved = 0;
    };
    const onEnter = (e: PointerEvent) => {
      if (e.pointerType === 'mouse') hover = true;
    };
    const onLeave = () => {
      hover = false;
    };
    const onFocus = (e: FocusEvent) => {
      const el = e.target as HTMLElement;
      if (!el.matches(':focus-visible')) return;
      const i = cards.findIndex((c) => c.contains(el));
      if (i < 0) return;
      const loop = pitch * n;
      let d = (i * pitch - offset) % loop;
      if (d > loop / 2) d -= loop;
      if (d < -loop / 2) d += loop;
      target = offset + d;
      hover = true;
    };
    const prevent = (e: Event) => e.preventDefault();

    root.addEventListener('pointerdown', onDown);
    root.addEventListener('pointermove', onMove);
    root.addEventListener('pointerup', onUp);
    root.addEventListener('pointercancel', onUp);
    root.addEventListener('pointerenter', onEnter);
    root.addEventListener('pointerleave', onLeave);
    root.addEventListener('focusin', onFocus);
    root.addEventListener('focusout', onLeave);
    root.addEventListener('dragstart', prevent);
    // no document e em captura, para ganhar à transição entre páginas
    const onDocClick = (e: MouseEvent) => {
      if (root.contains(e.target as Node)) onClick(e);
    };
    window.addEventListener('click', onDocClick, true);
    window.addEventListener('scroll', onScroll, { passive: true });
    const ro = new ResizeObserver(() => {
      measure();
      render();
    });
    ro.observe(root);

    return () => {
      io.disconnect();
      ro.disconnect();
      cancelAnimationFrame(raf);
      root.removeEventListener('pointerdown', onDown);
      root.removeEventListener('pointermove', onMove);
      root.removeEventListener('pointerup', onUp);
      root.removeEventListener('pointercancel', onUp);
      root.removeEventListener('pointerenter', onEnter);
      root.removeEventListener('pointerleave', onLeave);
      root.removeEventListener('focusin', onFocus);
      root.removeEventListener('focusout', onLeave);
      root.removeEventListener('dragstart', prevent);
      window.removeEventListener('click', onDocClick, true);
      window.removeEventListener('scroll', onScroll);
      delete root.dataset.active;
      for (const c of cards) c.removeAttribute('style');
    };
  }, [count]);

  return (
    <div className={styles.drum} ref={rootRef}>
      <ul className={styles.track}>
        {home.servicesCards.map((s, i) => (
          <li key={i} className={styles.slide}>
            <Link to={`/servicos?f=${s.category}#catalogo`} className={styles.card} draggable={false}>
              <Img src={s.photo} alt="" className={styles.img} draggable={false} />
              <span className={styles.shade} />
              <span className={styles.body}>
                <strong className={styles.title}>{s.title}</strong>
                <span className={styles.text}>
                  <span>{s.text}</span>
                </span>
              </span>
              <span className={styles.more} aria-hidden>
                <ArrowUpRight />
              </span>
            </Link>
          </li>
        ))}
      </ul>
    </div>
  );
}
