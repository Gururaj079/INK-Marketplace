import React, { useEffect, useRef } from "react";
import "./ink-order-success.css";

/**
 * INK order-success overlay (React integration).
 * Render only after your server confirms the order:
 * <InkOrderSuccess open={showSuccess} orderId={confirmedOrderId} onClose={() => setShowSuccess(false)} />
 * The existing INK site is currently vanilla HTML/CSS/JS, so this component is for a React route/app.
 */
export default function InkOrderSuccess({ open, orderId, onClose }) {
  const cardRef = useRef(null);
  const copyRef = useRef(null);
  useEffect(() => {
    if (!open || !cardRef.current || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    let ctx;
    import("gsap").then(({ gsap }) => {
      if (!cardRef.current) return;
      ctx = gsap.context(() => {
        gsap.fromTo(cardRef.current, { y: 28, scale: 0.95, autoAlpha: 0 }, { y: 0, scale: 1, autoAlpha: 1, duration: 0.78, ease: "back.out(1.45)" });
        gsap.fromTo(".ink-react-check", { scale: 0.45, rotate: -14 }, { scale: 1, rotate: 0, duration: 0.72, delay: 0.12, ease: "elastic.out(1,.5)" });
        gsap.fromTo(".ink-react-spark", { scale: 0, autoAlpha: 0 }, { scale: 1, autoAlpha: 1, duration: 0.32, stagger: 0.07, delay: 0.28, yoyo: true, repeat: 1 });
      }, cardRef);
    }).catch(() => {});
    return () => ctx?.revert();
  }, [open]);

  if (!open || !orderId) return null;
  async function copyCode() {
    try {
      await navigator.clipboard.writeText(String(orderId));
      if (copyRef.current) copyRef.current.textContent = "COPIED ✓";
    } catch {
      if (copyRef.current) copyRef.current.textContent = "SELECT CODE ABOVE";
    }
  }
  return (
    <div className="ink-react-overlay" onMouseDown={e => { if (e.target === e.currentTarget) onClose?.(); }}>
      <section ref={cardRef} className="ink-react-card" role="dialog" aria-modal="true" aria-labelledby="ink-react-title">
        <span className="ink-react-spark spark-a" aria-hidden="true"/><span className="ink-react-spark spark-b" aria-hidden="true"/><span className="ink-react-spark spark-c" aria-hidden="true"/>
        <div className="ink-react-mark" aria-hidden="true"><span className="ink-react-ring"/><span className="ink-react-ring ring-two"/><span className="ink-react-check">✓</span></div>
        <p className="ink-react-eyebrow">INK · ORDER CONFIRMED</p>
        <h2 id="ink-react-title">Your next build<br/>is in motion.</h2>
        <p className="ink-react-subtitle">Your order was placed successfully. Save this code to check updates later.</p>
        <span className="ink-react-code-label">YOUR ORDER CODE</span>
        <div className="ink-react-code-row"><strong>{orderId}</strong><button ref={copyRef} onClick={copyCode} type="button">COPY CODE ↗</button></div>
        <p className="ink-react-note">We don't store your login/logout details for order updates. <strong>Copy and keep this code safe</strong> to look up your order.</p>
        <button className="ink-react-continue" onClick={onClose} type="button">CONTINUE EXPLORING ↗</button>
      </section>
    </div>
  );
}
