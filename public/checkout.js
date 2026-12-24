/* RASSAM — Checkout dialog. Works from the home page drawer, the Buy Components page
   and the product page (Buy Now).
   Stash data comes only from window.RASSAM (app.js). The order is still POSTed to
   /api/orders: { name, phone, pincode, address, paymentMethod: "cod", items:[{id, qty}] }.
   The server re-prices the order and validates everything again; totals here are an estimate.
   Cash on Delivery is the supported payment method. */
(() => {
  "use strict";

  // Load the branded success popup on checkout routes that forgot to include its script.
  let orderSuccessScriptPromise = null;
  function ensureOrderSuccessScript() {
    if (window.INKOrderSuccess && typeof window.INKOrderSuccess.show === "function") return Promise.resolve(true);
    if (orderSuccessScriptPromise) return orderSuccessScriptPromise;
    orderSuccessScriptPromise = new Promise((resolve) => {
      const script = document.createElement("script");
      script.src = new URL("order-success.js", document.baseURI).href;
      script.addEventListener("load", () => resolve(!!(window.INKOrderSuccess && typeof window.INKOrderSuccess.show === "function")), { once: true });
      script.addEventListener("error", () => resolve(false), { once: true });
      document.head.appendChild(script);
    });
    return orderSuccessScriptPromise;
  }

  const data = window.RASSAM;
  if (!data) return;

  const { PRODUCTS, money, escapeHTML } = data;

  // ── Validation (browser side) ────────────────────────
  // The server MUST repeat these checks; frontend validation alone is not security.
  const NAME_RE = /^.{2,60}$/;

  // Indian mobile: 10 digits starting 6-9, optional +91 / 91 prefix, spaces or hyphens allowed.
  // Returns the clean 10-digit number, or null if invalid (never "fixes" a bad number).
  function normalizePhone(raw) {
    const text = String(raw || "").trim();
    if (!/^\+?[0-9\s-]+$/.test(text)) return null;
    let digits = text.replace(/[\s-]/g, "");
    if (digits.startsWith("+91")) digits = digits.slice(3);
    else if (digits.startsWith("+")) return null;
    else if (digits.length === 12 && digits.startsWith("91"))
      digits = digits.slice(2);
    return /^[6-9][0-9]{9}$/.test(digits) ? digits : null;
  }

  // Indian PIN: exactly 6 digits, first digit 1-9.
  const isPincode = (raw) => /^[1-9][0-9]{5}$/.test(String(raw || "").trim());

  const VALIDATORS = {
    name: (v) =>
      NAME_RE.test(v.trim()) ? "" : "Enter your full name (2–60 characters).",
    phone: (v) =>
      normalizePhone(v)
        ? ""
        : "Enter a valid 10-digit Indian mobile number (starts with 6–9). +91 is optional.",
    pincode: (v) =>
      isPincode(v)
        ? ""
        : "Enter a 6-digit PIN code that does not start with 0.",
    address: (v) =>
      v.trim().length >= 10 && v.trim().length <= 300
        ? ""
        : "Enter your full delivery address (10–300 characters).",
  };

  // The Cancel button and fields are styled explicitly so they stay readable on every page.
  // Scoped to dialog.checkout-dialog; buy.css already styles the dialog on the Buy page.
  function ensureStyles() {
    if (document.getElementById("checkout-dialog-styles")) return;
    const style = document.createElement("style");
    style.id = "checkout-dialog-styles";
    style.textContent = `
    dialog.checkout-dialog .checkout-heading {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
}

dialog.checkout-dialog .checkout-heading h3 {
  margin: 0 0 18px;
}

dialog.checkout-dialog .checkout-top-close {
  flex-shrink: 0;
  width: 40px;
  height: 40px;
  margin-bottom: 18px;
  border: 1px solid var(--border, rgba(255, 255, 255, 0.18));
  border-radius: 50%;
  background: transparent;
  color: #ff69b4;
  font-size: 26px;
  cursor: pointer;
}

dialog.checkout-dialog .checkout-top-close:hover {
  background: rgba(255, 105, 180, 0.14);
}
      body:not(.buy-page) dialog.checkout-dialog {
        width: min(560px, calc(100% - 28px)); max-height: 88dvh; overflow-y: auto;
        padding: 0; color: #28221d; background: #fffaf3;
        border: 1px solid #e3d2c5; border-radius: 10px;
        box-shadow: 0 24px 90px rgba(46, 34, 28, 0.3);
      }
      body:not(.buy-page) dialog.checkout-dialog::backdrop { background: rgba(39,30,26,.6); }
      body:not(.buy-page) dialog.checkout-dialog .sell-form { padding: clamp(20px, 5vw, 34px); }
      body:not(.buy-page) dialog.checkout-dialog h3 { color: #28221d; }
      body:not(.buy-page) dialog.checkout-dialog .checkout-lines { padding: 14px; background: #f7efe6; border: 1px solid #e7d9cc; border-radius: 6px; }
      body:not(.buy-page) dialog.checkout-dialog .checkout-line,
      body:not(.buy-page) dialog.checkout-dialog .checkout-line strong,
      body:not(.buy-page) dialog.checkout-dialog .sell-form label { color: #3b322a; text-transform: none; letter-spacing: 0; font: 600 12px var(--sans, sans-serif); }
      body:not(.buy-page) dialog.checkout-dialog input,
      body:not(.buy-page) dialog.checkout-dialog textarea {
        color: #28221d !important; background: #fffdf9 !important;
        border: 1px solid #cdbba9 !important; border-radius: 6px;
      }
      body:not(.buy-page) dialog.checkout-dialog input[aria-invalid="true"],
      body:not(.buy-page) dialog.checkout-dialog textarea[aria-invalid="true"] { border-color: #b3261e !important; }
      body:not(.buy-page) dialog.checkout-dialog .sell-msg { color: #51473d; }
      body:not(.buy-page) dialog.checkout-dialog .sell-actions { gap: 10px; flex-wrap: wrap; }
      /* Cancel: clearly visible but secondary to Place order */
      body:not(.buy-page) dialog.checkout-dialog .sell-cancel {
        min-height: 46px; padding: 0 22px; color: #6b3a4c; background: #fff;
        border: 1.5px solid #b77983; border-radius: 999px; font: 700 13px var(--sans, sans-serif);
        cursor: pointer; transition: background .18s, border-color .18s;
      }
      body:not(.buy-page) dialog.checkout-dialog .sell-cancel:hover { background: #f8e3ea; border-color: #a63f68; }
      body:not(.buy-page) dialog.checkout-dialog .sell-cancel:focus-visible,
      body:not(.buy-page) dialog.checkout-dialog .button-primary:focus-visible { outline: 3px solid #a63f68; outline-offset: 3px; }
      body:not(.buy-page) dialog.checkout-dialog .button-primary { min-height: 46px; }
      body:not(.buy-page) dialog.checkout-dialog .button-primary:disabled { opacity: .55; cursor: not-allowed; }
      dialog.checkout-dialog .field-error { display: block; min-height: 1.2em; margin-top: 5px; color: #b3261e; font: 500 12px/1.4 var(--sans, sans-serif); text-transform: none; letter-spacing: 0; }
      dialog.checkout-dialog .sell-actions .sell-cancel { color: #6b3a4c; }
      dialog.checkout-dialog .pay-methods { margin: 0 0 16px; padding: 0; border: 0; display: grid; gap: 8px; }
      dialog.checkout-dialog .pay-methods legend { padding: 0 0 8px; font: 700 12px var(--sans, sans-serif); color: #51473d; }
      dialog.checkout-dialog label.pay-option { display: flex !important; flex-direction: row !important; align-items: flex-start; gap: 12px; margin: 0 !important; padding: 12px 14px; background: #fffdf9; border: 1.5px solid #dfd0c3; border-radius: 10px; cursor: pointer; text-transform: none; letter-spacing: 0; }
      dialog.checkout-dialog label.pay-option:has(input:checked) { border-color: #a63f68; background: #fdeef3; }
      dialog.checkout-dialog label.pay-option:focus-within { outline: 3px solid #a63f68; outline-offset: 2px; }
      dialog.checkout-dialog .pay-option input[type="radio"] { width: 18px !important; height: 18px !important; min-height: 0 !important; margin: 2px 0 0 !important; padding: 0 !important; display: inline-block !important; flex: 0 0 auto; accent-color: #a63f68; }
      dialog.checkout-dialog .pay-option span { display: grid; gap: 2px; color: #28221d; font: 600 13px var(--sans, sans-serif); text-transform: none; letter-spacing: 0; }
      dialog.checkout-dialog .pay-option small { color: #6a5f55; font: 400 12px/1.4 var(--sans, sans-serif); }
      dialog.checkout-dialog .pay-actions { display: flex; gap: 10px; flex-wrap: wrap; justify-content: flex-end; margin-top: 18px; }
      @media (max-width: 480px) {
        dialog.checkout-dialog .sell-row { grid-template-columns: 1fr; gap: 0; }
        dialog.checkout-dialog .sell-actions { display: grid; grid-template-columns: 1fr; }
        dialog.checkout-dialog .sell-actions button { width: 100%; }
      }`;
    document.head.appendChild(style);
  }

  // Build order lines from either the whole Stash or a { productId: qty } override (Buy Now).
  function buildLines(source) {
    return PRODUCTS.map((p) => {
      const requested = Math.floor(Number(source[p.id])) || 0;
      const available = Math.min(
        99,
        Math.max(0, Math.floor(Number(p.stock) || 0)),
      );
      const qty = Math.max(0, Math.min(requested, available));
      return { id: p.id, name: p.name, qty, sub: p.price * qty };
    }).filter((line) => line.qty > 0);
  }

  // Capture phase runs before the fallback handler in app.js.
  window.addEventListener(
    "click",
    (e) => {
      const trigger =
        e.target instanceof Element &&
        e.target.closest("#review-stash, #stash-checkout");
      if (!trigger) return;
      e.preventDefault();
      e.stopImmediatePropagation();

      // If the stash drawer is open, close it first.
      data.closeStash();
      openCheckout();
    },
    true,
  );

  function openCheckout(override) {
    const lines = buildLines(override || data.getStash());
    const total = lines.reduce((sum, l) => sum + l.sub, 0);

    const dlg = document.createElement("dialog");
    ensureStyles();
    dlg.className = "sell-dialog checkout-dialog";
    dlg.innerHTML = lines.length
      ? `
      <form class="sell-form" id="checkout-form" novalidate>
      <div class="checkout-heading">
  <h3>Place your order</h3>
  <button
    type="button"
    class="checkout-top-close"
    data-close
    aria-label="Close checkout"
    title="Close checkout"
  >×</button>
</div>
        <div class="checkout-lines">
          ${lines
            .map(
              (l) => `
            <div class="checkout-line">
              <span>${escapeHTML(l.name)} × ${l.qty}</span>
              <strong>${money(l.sub)}</strong>
            </div>`,
            )
            .join("")}
          <div class="checkout-line checkout-total">
            <span>Estimated total</span><strong>${money(total)}</strong>
          </div>
        </div>
        <label>Full name
          <input name="name" required maxlength="60" autocomplete="name" />
          <span class="field-error" data-error-for="name" role="alert"></span>
        </label>
        <div class="sell-row">
          <label>Mobile number
            <input name="phone" type="tel" required inputmode="tel" autocomplete="tel" maxlength="17" placeholder="98765 43210 or +91 98765 43210" />
            <span class="field-error" data-error-for="phone" role="alert"></span>
          </label>
          <label>PIN code
            <input name="pincode" required inputmode="numeric" autocomplete="postal-code" maxlength="6" placeholder="6 digits" />
            <span class="field-error" data-error-for="pincode" role="alert"></span>
          </label>
        </div>
        <label>Delivery address
          <textarea name="address" required maxlength="300" autocomplete="street-address"></textarea>
          <span class="field-error" data-error-for="address" role="alert"></span>
        </label>
        <fieldset class="pay-methods">
          <legend>Payment method</legend>
          <label class="pay-option">
            <input type="radio" name="paymentMethod" value="cod" />
            <span>Cash on Delivery<small>Pay in cash when your order arrives. Not charged now.</small></span>
          </label>
          <span class="field-error" data-error-for="paymentMethod" role="alert"></span>
        </fieldset>
        <p class="sell-msg" id="checkout-msg" role="status" aria-live="polite"></p>
        <div class="sell-actions">
          <button class="sell-cancel" type="button" data-close>Cancel</button>
          <button class="btn btn-primary button-primary" type="submit">Place order <span aria-hidden="true">↗</span></button>
        </div>
      </form>`
      : `
      <div class="sell-form">
        <h3>Your stash is empty.</h3>
        <p class="sell-msg">Add a component first, then come back to checkout.</p>
        <div class="sell-actions"><button class="sell-cancel" type="button" data-close>Close</button></div>
      </div>`;

    document.body.appendChild(dlg);
    dlg.addEventListener("close", () => dlg.remove());
    dlg
      .querySelectorAll("[data-close]")
      .forEach((b) => b.addEventListener("click", () => dlg.close()));
    dlg.showModal();

    const form = dlg.querySelector("#checkout-form");
    if (!form) return;
    const msg = dlg.querySelector("#checkout-msg");
    const submit = form.querySelector('[type="submit"]');

    let submitting = false;
    let acknowledgmentPending = false;
    form.noValidate = true;

    function checkField(field) {
      const input = form.elements[field];
      const error = VALIDATORS[field](input.value);
      input.setAttribute("aria-invalid", error ? "true" : "false");
      form.querySelector(`[data-error-for="${field}"]`).textContent = error;
      return !error;
    }

    form.querySelectorAll('input[name="paymentMethod"]').forEach((radio) =>
      radio.addEventListener("change", () => {
        form.querySelector('[data-error-for="paymentMethod"]').textContent = "";
      }),
    );

    Object.keys(VALIDATORS).forEach((field) => {
      const input = form.elements[field];
      input.addEventListener("blur", () => checkField(field));
      input.addEventListener("input", () => {
        if (input.getAttribute("aria-invalid") === "true") checkField(field);
      });
    });

    form.addEventListener("submit", async (e) => {
      e.preventDefault();
      if (submitting || acknowledgmentPending) return;

      // Validate the existing checkout fields.
      let firstBad = null;
      const payInputs = form.querySelectorAll('input[name="paymentMethod"]');
      const payError = form.querySelector('[data-error-for="paymentMethod"]');

      if (!form.querySelector('input[name="paymentMethod"]:checked')) {
        payError.textContent =
          "Choose Cash on Delivery.";
        firstBad = payInputs[0];
      } else {
        payError.textContent = "";
      }

      Object.keys(VALIDATORS).forEach((field) => {
        if (!checkField(field) && !firstBad) {
          firstBad = form.elements[field];
        }
      });

      if (firstBad) {
        msg.textContent = "Please fix the highlighted fields.";
        firstBad.focus();
        return;
      }

      const fd = Object.fromEntries(new FormData(form).entries());
      fd.name = fd.name.trim();
      fd.address = fd.address.trim();
      fd.pincode = fd.pincode.trim();
      fd.phone = normalizePhone(fd.phone);

      const items = lines.map((line) => ({
        id: line.id,
        qty: line.qty,
      }));

      // Ask for acknowledgment without replacing or destroying the form.
      acknowledgmentPending = true;
      let acknowledged = false;

      try {
        acknowledged = await requestOrderAcknowledgment();
      } catch (error) {
        console.error("Order acknowledgment could not be opened:", error);
      } finally {
        acknowledgmentPending = false;
      }

      if (!acknowledged) return;

      submitting = true;
      submit.disabled = true;

      msg.textContent =
        "Just a few valuable seconds… 🌿\n" +
        "We're processing your order with care. Please wait a moment while we confirm your details.\n" +
        "Please don't refresh or close this page while we process your order.";

      msg.style.whiteSpace = "pre-line";

      const processingOverlay = showOrderProcessing(dlg);

      try {
        const res = await fetch(
          "/api/orders",
          {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ ...fd, items }),
          },
        );

        const result = await res.json();

        // Remove the waiting screen when the request has returned.
        processingOverlay.remove();

        if (!res.ok || !result.success) {
          throw new Error(result.message || "Could not place the order.");
        }

        try {
          localStorage.setItem("rassam-order", result.order.id);
        } catch {
          // Storage may be unavailable; the order can still succeed.
        }

        const ids = lines.map((line) => line.id);

        data.removeItems(ids);

        const popupLoaded = await ensureOrderSuccessScript();
        if (popupLoaded && window.INKOrderSuccess && typeof window.INKOrderSuccess.show === "function") {
          const shown = window.INKOrderSuccess.show({ orderId: result.order.id, paymentMethod: "Cash on Delivery" });
          if (shown) {
            dlg.close();
          } else {
            showDone(form, dlg, "Your order is placed successfully!", [
              `Order ID: <strong>${escapeHTML(result.order.id)}</strong>`,
              `Payment: <strong>Cash on Delivery</strong>. Pay when it arrives.`,
            ]);
          }
        } else {
          showDone(form, dlg, "Your order is placed successfully!", [
            `Order ID: <strong>${escapeHTML(result.order.id)}</strong>`,
            `Payment: <strong>Cash on Delivery</strong>. Pay when it arrives.`,
          ]);
        }

      } catch (err) {
        processingOverlay.remove();
        msg.textContent =
          err instanceof Error
            ? err.message
            : "Could not place the order. Please try again.";

        msg.style.whiteSpace = "";
        submitting = false;
        submit.disabled = false;
      }
    });
  }

  // ── Order confirmation screens ───────────────────
  function requestOrderAcknowledgment() {
    return new Promise((resolve) => {
      const acknowledgment = document.createElement("dialog");

      acknowledgment.setAttribute("aria-labelledby", "rassam-ack-title");
      acknowledgment.style.cssText =
        "width:min(92vw,520px);max-height:85vh;overflow:auto;" +
        "padding:0;border:1px solid #dedbd2;border-radius:18px;" +
        "background:#fffdf8;color:#20251f;" +
        "box-shadow:0 24px 80px rgba(0,0,0,.28);";

      acknowledgment.innerHTML = `
        <div style="padding:24px;font-family:inherit;">
          <p style="margin:0 0 8px;color:#68745f;font-size:12px;letter-spacing:.12em;text-transform:uppercase;">
            One quick thing
          </p>
          <h2 id="rassam-ack-title" style="margin:0 0 16px;font-size:24px;line-height:1.2;">
            Before you place your order
          </h2>

          <div style="font-size:14px;line-height:1.65;">
            <p>
              <strong>Used components:</strong>
              RASSAM makes an effort to check used components, but we cannot
              guarantee that every item will work perfectly in every setup.
              Please review the listing and contact us if you have concerns.
            </p>
            <p>
              <strong>Your privacy:</strong>
              Your order details are used to process your order and coordinate
              collection or delivery. Order-related communication may take place
              through WhatsApp. WhatsApp has its own privacy practices, so please
              avoid sharing unnecessary sensitive information.
            </p>
          </div>

          <label style="display:flex;gap:10px;align-items:flex-start;margin:18px 0;padding:14px;border:1px solid #e3e1d9;border-radius:12px;font-size:13px;line-height:1.5;cursor:pointer;">
            <input id="rassam-order-ack" type="checkbox"
              style="margin-top:3px;flex:0 0 auto;width:17px;height:17px;">
            <span>I have read and understood the information above and want to continue with my order.</span>
          </label>

          <p id="rassam-ack-error" role="alert"
            style="display:none;margin:0 0 12px;color:#a12e2e;font-size:13px;">
            Please check the acknowledgment box to continue.
          </p>

          <div style="display:flex;flex-wrap:wrap;gap:10px;justify-content:flex-end;">
            <button type="button" data-ack-back
              style="min-height:42px;padding:10px 16px;border:1px solid #d7d5cc;border-radius:10px;background:transparent;color:inherit;font:inherit;cursor:pointer;">
              Go Back
            </button>
            <button type="button" data-ack-confirm disabled
              style="min-height:42px;padding:10px 16px;border:0;border-radius:10px;background:#263b2c;color:#fff;font:inherit;font-weight:600;cursor:pointer;opacity:.55;">
              Confirm &amp; Place Order
            </button>
          </div>
        </div>
      `;

      document.body.appendChild(acknowledgment);

      const checkbox = acknowledgment.querySelector("#rassam-order-ack");
      const error = acknowledgment.querySelector("#rassam-ack-error");
      const confirmButton = acknowledgment.querySelector("[data-ack-confirm]");
      const backButton = acknowledgment.querySelector("[data-ack-back]");

      let settled = false;

      const finish = (accepted) => {
        if (settled) return;
        settled = true;

        if (acknowledgment.open) acknowledgment.close();
        acknowledgment.remove();
        resolve(accepted);
      };

      checkbox.addEventListener("change", () => {
        confirmButton.disabled = !checkbox.checked;
        confirmButton.style.opacity = checkbox.checked ? "1" : ".55";
        error.style.display = "none";
      });

      backButton.addEventListener("click", () => finish(false));

      confirmButton.addEventListener("click", () => {
        if (!checkbox.checked) {
          error.style.display = "block";
          checkbox.focus();
          return;
        }

        finish(true);
      });

      acknowledgment.addEventListener("cancel", (event) => {
        event.preventDefault();
        finish(false);
      });

      try {
        acknowledgment.showModal();
      } catch (error) {
        acknowledgment.remove();
        resolve(false);
      }
    });
  }

  function showOrderProcessing(dlg) {
    const overlay = document.createElement("div");

    overlay.setAttribute("role", "status");
    overlay.setAttribute("aria-live", "polite");

    overlay.style.cssText =
      "position:fixed;inset:0;z-index:2147483000;" +
      "display:flex;align-items:center;justify-content:center;" +
      "padding:22px;box-sizing:border-box;" +
      "background:rgba(16,24,18,.66);";

    overlay.innerHTML = `
      <div style="width:min(100%,410px);box-sizing:border-box;padding:28px 24px;border-radius:20px;background:#fffdf8;color:#20251f;text-align:center;box-shadow:0 24px 70px rgba(0,0,0,.25);font-family:inherit;">
        <div aria-hidden="true" style="font-size:30px;margin-bottom:12px;">🌿</div>
        <h2 style="margin:0 0 12px;font-size:23px;line-height:1.25;">
          Just a few valuable seconds…
        </h2>
        <p style="margin:0 0 12px;font-size:14px;line-height:1.65;">
          We're processing your order with care. Please wait a moment while we confirm your details.
        </p>
        <p style="margin:0;color:#68745f;font-size:12px;line-height:1.6;">
          Please don't refresh or close this page while we process your order.
        </p>
        <div aria-hidden="true" style="width:30px;height:30px;margin:20px auto 0;border:3px solid #dce3d9;border-top-color:#36543d;border-radius:50%;animation:rassam-order-spin .8s linear infinite;"></div>
      </div>
    `;

    if (!document.getElementById("rassam-order-processing-style")) {
      const style = document.createElement("style");
      style.id = "rassam-order-processing-style";
      style.textContent =
        "@keyframes rassam-order-spin{to{transform:rotate(360deg)}}";
      document.head.appendChild(style);
    }

    dlg.appendChild(overlay);
    return overlay;
  }
  function showDone(form, dlg, title, htmlLines) {
    form.innerHTML = `
      <h3>${title}</h3>
      ${htmlLines.map((l) => `<p class="sell-msg">${l}</p>`).join("")}
      <div class="sell-actions"><button class="btn btn-primary button-primary" type="button" data-done>Done</button></div>`;
    form
      .querySelector("[data-done]")
      .addEventListener("click", () => dlg.close());
  }

  data.openCheckout = openCheckout;
})();
