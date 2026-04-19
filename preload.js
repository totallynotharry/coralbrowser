const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('coral', {
  getSettings: () => ipcRenderer.invoke('settings:get'),
  setSetting: (key, value) => ipcRenderer.invoke('settings:set', key, value),
  selectFile: (filters) => ipcRenderer.invoke('browser:select-file', filters),
  saveScreenshot: (dataUrl) => ipcRenderer.invoke('browser:save-screenshot', dataUrl)
});

function seededHash(seed) {
  let h = 0;
  for (let i = 0; i < seed.length; i += 1) {
    h = Math.imul(31, h) + seed.charCodeAt(i) | 0;
  }
  return Math.abs(h);
}

window.addEventListener('DOMContentLoaded', () => {
  const originalToDataURL = HTMLCanvasElement.prototype.toDataURL;
  const originalGetImageData = CanvasRenderingContext2D.prototype.getImageData;
  const originalGetParameter = WebGLRenderingContext.prototype.getParameter;
  const originalGetParameter2 = WebGL2RenderingContext ? WebGL2RenderingContext.prototype.getParameter : null;

  const salt = `coral-${navigator.userAgent}-${screen.width}x${screen.height}`;
  const noise = seededHash(salt) % 7;

  HTMLCanvasElement.prototype.toDataURL = function spoofedCanvas(...args) {
    const ctx = this.getContext('2d');
    if (ctx) {
      ctx.save();
      ctx.globalAlpha = 0.01;
      ctx.fillRect(noise, noise, 1, 1);
      ctx.restore();
    }
    return originalToDataURL.apply(this, args);
  };

  CanvasRenderingContext2D.prototype.getImageData = function spoofedImageData(...args) {
    const data = originalGetImageData.apply(this, args);
    if (data && data.data && data.data.length > noise + 3) {
      data.data[noise] = (data.data[noise] + 1) % 255;
    }
    return data;
  };

  const webglSpoof = function webglSpoofedGetParameter(parameter) {
    const VENDOR = 37445;
    const RENDERER = 37446;
    if (parameter === VENDOR) return 'CoralGPU';
    if (parameter === RENDERER) return 'Coral Renderer';
    return originalGetParameter.call(this, parameter);
  };

  WebGLRenderingContext.prototype.getParameter = webglSpoof;
  if (originalGetParameter2) {
    WebGL2RenderingContext.prototype.getParameter = webglSpoof;
  }

  Object.defineProperty(navigator, 'hardwareConcurrency', {
    get: () => 8
  });
});
