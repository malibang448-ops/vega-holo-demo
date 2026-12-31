/* SpritePlayer — canvas sprite-sheet animation web component.
 * Usage: <sprite-player src="sprite.jpg" cols="10" rows="16" frames="151"
 *                     cell-width="216" cell-height="384" fps="12"></sprite-player>
 * Or instantiate directly: new SpritePlayer(canvas, { src, cols, rows, frames, fps })
 */
(function () {
  "use strict";

  const DEFAULTS = {
    src: "sprite.jpg",
    cols: 10,
    rows: 16,
    frames: 151,
    fps: 12,
    cellWidth: 216,
    cellHeight: 384,
    loop: true,
    hoverPause: true,
  };

  class SpritePlayer {
    constructor(canvas, options = {}) {
      this.canvas = canvas;
      this.ctx = canvas.getContext("2d");
      Object.assign(this, DEFAULTS, options);

      this.img = new Image();
      this.img.src = this.src;
      this.frame = 0;
      this.last = 0;
      this.playing = false;

      this._onLoad = () => {
        this._resize();
        this.play();
      };
      this.img.addEventListener("load", this._onLoad);
      if (this.img.complete && this.img.naturalWidth) this._onLoad();

      if (this.hoverPause) {
        canvas.addEventListener("mouseenter", () => this.pause());
        canvas.addEventListener("mouseleave", () => this.play());
      }
      window.addEventListener("resize", () => this._resize());
    }

    _resize() {
      // Keep canvas backing store proportional to displayed size for crispness.
      const dpr = window.devicePixelRatio || 1;
      const w = this.canvas.clientWidth || this.canvas.width;
      const h = this.canvas.clientHeight || this.canvas.width * (this.cellHeight / this.cellWidth);
      this.canvas.width = Math.round(w * dpr);
      this.canvas.height = Math.round(h * dpr);
    }

    play() {
      if (this.playing) return;
      this.playing = true;
      this.last = performance.now();
      requestAnimationFrame((t) => this._tick(t));
    }

    pause() {
      this.playing = false;
    }

    _tick(now) {
      if (!this.playing) return;
      const interval = 1000 / this.fps;
      if (now - this.last >= interval) {
        this.last = now;
        this.frame += 1;
        if (this.frame >= this.frames) {
          if (!this.loop) { this.frame = this.frames - 1; this.pause(); }
          else this.frame = 0;
        }
        this._draw();
      }
      requestAnimationFrame((t) => this._tick(t));
    }

    _draw() {
      if (!this.img.naturalWidth) return;
      const col = this.frame % this.cols;
      const row = Math.floor(this.frame / this.cols);
      const cw = this.img.naturalWidth / this.cols;
      const ch = this.img.naturalHeight / this.rows;
      const { width: W, height: H } = this.canvas;
      this.ctx.imageSmoothingEnabled = true;
      this.ctx.imageSmoothingQuality = "high";
      this.ctx.clearRect(0, 0, W, H);
      // Cover-fit: scale cell to fill canvas, crop overflow — no distortion.
      const scale = Math.max(W / cw, H / ch);
      const dw = cw * scale, dh = ch * scale;
      this.ctx.drawImage(
        this.img,
        col * cw, row * ch, cw, ch,
        (W - dw) / 2, (H - dh) / 2, dw, dh
      );
    }
  }

  // Auto-mount: <sprite-player> elements
  class SpritePlayerElement extends HTMLElement {
    connectedCallback() {
      const canvas = document.createElement("canvas");
      canvas.className = "sprite-player-canvas";
      canvas.style.width = "100%";
      canvas.style.height = "100%";
      canvas.style.display = "block";
      this.appendChild(canvas);

      const num = (name, fallback) => {
        const v = this.getAttribute(name);
        return v === null ? fallback : Number(v);
      };
      this.player = new SpritePlayer(canvas, {
        src: this.getAttribute("src") || DEFAULTS.src,
        cols: num("cols", DEFAULTS.cols),
        rows: num("rows", DEFAULTS.rows),
        frames: num("frames", DEFAULTS.frames),
        fps: num("fps", DEFAULTS.fps),
        cellWidth: num("cell-width", DEFAULTS.cellWidth),
        cellHeight: num("cell-height", DEFAULTS.cellHeight),
        loop: this.getAttribute("loop") !== "false",
        hoverPause: this.getAttribute("hover-pause") !== "false",
      });
    }
  }

  if (!customElements.get("sprite-player")) {
    customElements.define("sprite-player", SpritePlayerElement);
  }

  window.SpritePlayer = SpritePlayer;
})();
