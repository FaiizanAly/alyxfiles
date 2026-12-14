/* ============================================================
   alyxfiles – script.js
   All JavaScript for the website
   Written to be easy to understand for beginners
   ============================================================ */

/* ============================================================
   GLOBAL STATE
   Variables that keep track of the current state of the app
   ============================================================ */

// Which tool is currently open (e.g. 'merge-pdf', 'compress-image')
let currentTool = null;

// The processed Blob (output file) for the current tool.
// We store it here so Download uses the EXACT SAME blob that was shown in the UI.
let processedBlob = null;

// toolState holds all temporary data needed for the current tool.
// For example: the loaded file, loaded PDF object, selected pages, etc.
// It also holds toolState.config so every process function can read the accent colors.
let toolState = {};

/* ============================================================
   NAVIGATION – hamburger menu for mobile
   ============================================================ */

function toggleMenu() {
  const navLinks = document.getElementById('navLinks');
  const hamburger = document.getElementById('navHamburger');
  const isOpen = navLinks.classList.toggle('open');
  hamburger.classList.toggle('open', isOpen);
  hamburger.setAttribute('aria-expanded', isOpen);
}

function closeMenu() {
  const navLinks = document.getElementById('navLinks');
  const hamburger = document.getElementById('navHamburger');
  if (navLinks) navLinks.classList.remove('open');
  if (hamburger) hamburger.classList.remove('open');
}

// Close the menu when the user clicks anywhere outside the navbar
document.addEventListener('click', function (event) {
  const navbar = document.getElementById('navbar');
  if (navbar && !navbar.contains(event.target)) {
    closeMenu();
  }
});

/* ============================================================
   CREATOR PROFILE MODAL
   ============================================================ */

let lastActiveElementBeforeCreatorModal = null;

function openCreatorModal() {
  const backdrop = document.getElementById('creatorModalBackdrop');
  const navBtn = document.getElementById('navCreatorBtn');
  const closeBtn = document.getElementById('closeCreatorModal');

  if (!backdrop) return;

  lastActiveElementBeforeCreatorModal = document.activeElement;
  backdrop.classList.add('active');
  backdrop.setAttribute('aria-hidden', 'false');
  if (navBtn) navBtn.setAttribute('aria-expanded', 'true');
  document.body.classList.add('modal-open');

  if (closeBtn) {
    closeBtn.focus();
  }
}

function closeCreatorModal() {
  const backdrop = document.getElementById('creatorModalBackdrop');
  const navBtn = document.getElementById('navCreatorBtn');

  if (!backdrop || !backdrop.classList.contains('active')) return;

  backdrop.classList.remove('active');
  backdrop.setAttribute('aria-hidden', 'true');
  if (navBtn) navBtn.setAttribute('aria-expanded', 'false');
  document.body.classList.remove('modal-open');

  if (lastActiveElementBeforeCreatorModal && typeof lastActiveElementBeforeCreatorModal.focus === 'function') {
    lastActiveElementBeforeCreatorModal.focus();
  }
}

function initCreatorModal() {
  const backdrop = document.getElementById('creatorModalBackdrop');
  const card = document.getElementById('creatorCard');

  if (backdrop) {
    // Clicking outside the ID card closes it
    backdrop.addEventListener('click', function (e) {
      if (e.target === backdrop) {
        closeCreatorModal();
      }
    });

    // Keyboard focus trap inside modal dialog
    backdrop.addEventListener('keydown', function (e) {
      if (e.key !== 'Tab') return;
      const focusable = backdrop.querySelectorAll('button, [href], input, select, textarea, [tabindex]:not([tabindex="-1"])');
      if (!focusable.length) return;
      const first = focusable[0];
      const last = focusable[focusable.length - 1];

      if (e.shiftKey) {
        if (document.activeElement === first) {
          e.preventDefault();
          last.focus();
        }
      } else {
        if (document.activeElement === last) {
          e.preventDefault();
          first.focus();
        }
      }
    });
  }

  // Clicking inside ID card must not close the popup
  if (card) {
    card.addEventListener('click', function (e) {
      e.stopPropagation();
    });
  }
}

// Pressing the Escape key closes it
document.addEventListener('keydown', function (e) {
  if (e.key === 'Escape' || e.key === 'Esc') {
    const backdrop = document.getElementById('creatorModalBackdrop');
    if (backdrop && backdrop.classList.contains('active')) {
      closeCreatorModal();
    }
  }
});

if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', initCreatorModal);
} else {
  initCreatorModal();
}


/* ============================================================
   HOME / WORKSPACE VISIBILITY
   ============================================================ */

function buildHomeUrl(keepHash) {
  const url = new URL(window.location.href);
  url.searchParams.delete('tool');
  if (!keepHash) url.hash = '';
  return url.pathname + url.search + url.hash;
}

function buildToolUrl(toolId) {
  const url = new URL(window.location.href);
  url.searchParams.set('tool', toolId);
  url.hash = '';
  return url.pathname + url.search;
}

function showHome(options) {
  const opts = options || {};
  document.getElementById('homePage').style.display = 'block';
  document.getElementById('toolWorkspace').style.display = 'none';
  const wasInTool = currentTool !== null;
  currentTool = null;
  resetToolState();
  window.scrollTo({ top: 0, behavior: 'smooth' });

  if (!opts.fromPopState && !opts.skipPush && wasInTool) {
    const state = { view: 'home', tool: null, step: null };
    if (opts.replace) {
      history.replaceState(state, '', buildHomeUrl(opts.keepHash));
    } else if (!history.state || history.state.view !== 'home') {
      history.pushState(state, '', buildHomeUrl(opts.keepHash));
    }
  }
}

function goBack() {
  const st = history.state;
  if (st && st.view === 'tool') {
    if (!st.isDirectEntry || st.step === 'loaded') {
      history.back();
      return;
    }
  }
  showHome({ replace: false });
}

function pushToolStep(step) {
  if (!currentTool) return;
  const st = history.state;
  if (st && st.view === 'tool' && st.tool === currentTool && st.step === step) return;
  history.pushState(
    { view: 'tool', tool: currentTool, step: step, isDirectEntry: !!(st && st.isDirectEntry) },
    '',
    buildToolUrl(currentTool)
  );
}

window.addEventListener('popstate', function (event) {
  const st = event.state;
  if (st && st.view === 'tool' && st.tool) {
    openTool(st.tool, { fromPopState: true });
    return;
  }
  const urlTool = new URLSearchParams(window.location.search).get('tool');
  if (urlTool && !st) {
    openTool(urlTool, { fromPopState: true });
    return;
  }
  showHome({ fromPopState: true });
});

function initAppNavigation() {
  const urlTool = new URLSearchParams(window.location.search).get('tool');
  if (urlTool) {
    openTool(urlTool, { replace: true, isDirectEntry: true });
  } else if (!history.state) {
    history.replaceState({ view: 'home', tool: null, step: null }, '', window.location.href);
  }
}

if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', initAppNavigation);
} else {
  initAppNavigation();
}


function showWorkspace(toolTitle, toolIconHTML) {
  document.getElementById('homePage').style.display = 'none';
  document.getElementById('toolWorkspace').style.display = 'block';
  document.getElementById('workspaceTitle').textContent = toolTitle;
  document.getElementById('workspaceIcon').innerHTML = toolIconHTML;
  window.scrollTo({ top: 0, behavior: 'smooth' });
}

/* ============================================================
   RESET TOOL STATE
   Clears all temporary data when switching tools or going home.
   Important for privacy – we don't keep user files around.
   ============================================================ */

function resetToolState() {
  // Revoke any temporary Object URLs we created to free browser memory
  if (toolState.objectUrls && toolState.objectUrls.length > 0) {
    toolState.objectUrls.forEach(function (url) {
      URL.revokeObjectURL(url);
    });
  }
  // Clear the processed blob reference
  processedBlob = null;
  // Reset all tool-specific data
  toolState = {};
}

/* ============================================================
   OPEN A TOOL
   Called when the user clicks "Open Tool" on a tool card.

   THE FIX FOR "config is not defined":
   We save the config object into toolState.config right here.
   Every process function reads toolState.config instead of
   relying on a variable that was only in the render function's scope.
   ============================================================ */

function openTool(toolId, options) {
  const opts = options || {};
  currentTool = toolId;
  resetToolState();

  // Each tool has a title and accent color for its workspace
  const allTools = {
    'merge-pdf':      { title: 'Merge PDF',        accent: '#FF5252', accentBg: '#FFF5F5' },
    'split-pdf':      { title: 'Split PDF',         accent: '#FF9800', accentBg: '#FFF8F0' },
    'delete-pages':   { title: 'Delete Pages',      accent: '#E91E63', accentBg: '#FFF0F5' },
    'organize-pdf':   { title: 'Organize PDF',      accent: '#9C27B0', accentBg: '#F8F0FF' },
    'rotate-pdf':     { title: 'Rotate PDF',        accent: '#2196F3', accentBg: '#F0F7FF' },
    'compress-pdf':   { title: 'Compress PDF',      accent: '#4CAF50', accentBg: '#F0FFF0' },
    'pdf-to-image':   { title: 'PDF → Image',       accent: '#00BCD4', accentBg: '#F0FEFF' },
    'image-to-pdf':   { title: 'Image → PDF',       accent: '#3F51B5', accentBg: '#F0F1FF' },
    'compress-image': { title: 'Compress Image',    accent: '#4CAF50', accentBg: '#F0FFF0' },
    'resize-image':   { title: 'Resize Image',      accent: '#9C27B0', accentBg: '#F8F0FF' },
    'crop-image':     { title: 'Crop Image',        accent: '#FF9800', accentBg: '#FFF8F0' },
    'convert-image':  { title: 'Convert Image',     accent: '#009688', accentBg: '#F0FFFD' },
    'enhance-image':  { title: 'Enhance Image',     accent: '#2196F3', accentBg: '#F0F7FF' },
    'scan-enhance':    { title: 'Scan Enhance',       accent: '#673AB7', accentBg: '#F5F0FF' },
    'exif-cleaner':    { title: 'EXIF Metadata Cleaner', accent: '#E53935', accentBg: '#FFF5F5' },
    'merge-documents': { title: 'Merge Documents',   accent: '#6D4C41', accentBg: '#EFEBE9' },
    'privacy-check':   { title: 'PDF Privacy Check', accent: '#1565C0', accentBg: '#E3F2FD' },
    'word-to-pdf':     { title: 'Word → PDF',        accent: '#1E88E5', accentBg: '#E3F2FD' },
    'pdf-to-word':     { title: 'PDF → Word',        accent: '#00897B', accentBg: '#E0F2F1' },
    'batch-images':    { title: 'Batch Images',       accent: '#FF8F00', accentBg: '#FFF8E1' },
    'batch-pdf':       { title: 'Batch PDF',          accent: '#558B2F', accentBg: '#F1F8E9' },
  };

  const config = allTools[toolId];
  if (!config) {
    if (opts.isDirectEntry) showHome({ fromPopState: true });
    return;
  }
  if (!opts.fromPopState) {
    const st = history.state;
    const newState = { view: 'tool', tool: toolId, step: 'upload', isDirectEntry: !!opts.isDirectEntry };
    if (opts.replace) {
      history.replaceState(newState, '', buildToolUrl(toolId));
    } else if (!st || st.view !== 'tool' || st.tool !== toolId || st.step !== 'upload') {
      history.pushState(newState, '', buildToolUrl(toolId));
    }
  }

  // *** KEY FIX: Save config into toolState so ALL process functions can access it ***
  toolState.config = config;

  // Apply this tool's accent colors to the workspace CSS variables
  const workspace = document.getElementById('toolWorkspace');
  workspace.style.setProperty('--tool-accent', config.accent);
  workspace.style.setProperty('--tool-accent-bg', config.accentBg);

  // Build the small colored icon for the workspace header
  const iconHTML = `<div style="width:36px;height:36px;background:${config.accentBg};border-radius:8px;display:flex;align-items:center;justify-content:center;"><span style="font-size:18px;">📄</span></div>`;

  showWorkspace(config.title, iconHTML);

  // Clear the workspace body and render the correct tool UI
  const body = document.getElementById('workspaceBody');
  body.innerHTML = '';

  switch (toolId) {
    case 'merge-pdf':      renderMergePdf(body);      break;
    case 'split-pdf':      renderSplitPdf(body);      break;
    case 'delete-pages':   renderDeletePages(body);   break;
    case 'organize-pdf':   renderOrganizePdf(body);   break;
    case 'rotate-pdf':     renderRotatePdf(body);     break;
    case 'compress-pdf':   renderCompressPdf(body);   break;
    case 'pdf-to-image':   renderPdfToImage(body);    break;
    case 'image-to-pdf':   renderImageToPdf(body);    break;
    case 'compress-image': renderCompressImage(body); break;
    case 'resize-image':   renderResizeImage(body);   break;
    case 'crop-image':     renderCropImage(body);     break;
    case 'convert-image':  renderConvertImage(body);  break;
    case 'enhance-image':  renderEnhanceImage(body);  break;
    case 'scan-enhance':   renderScanEnhance(body);   break;
    case 'exif-cleaner':   renderExifCleaner(body);   break;
    case 'merge-documents': renderMergeDocuments(body); break;
    case 'privacy-check':   renderPrivacyCheck(body);   break;
    case 'word-to-pdf':     renderWordToPdf(body);      break;
    case 'pdf-to-word':     renderPdfToWord(body);      break;
    case 'batch-images':    renderBatchImages(body);    break;
    case 'batch-pdf':       renderBatchPdf(body);       break;
    default:
      body.innerHTML = '<p style="color:var(--text-secondary);">Tool not found.</p>';
  }
}

/* ============================================================
   HELPER FUNCTIONS
   Simple reusable utilities used across the whole app
   ============================================================ */

// Format a file size in bytes to a readable string like "3.17 MB"
function formatFileSize(bytes) {
  if (bytes === 0) return '0 B';
  if (bytes < 1024) return bytes + ' B';
  if (bytes < 1024 * 1024) return (bytes / 1024).toFixed(1) + ' KB';
  return (bytes / (1024 * 1024)).toFixed(2) + ' MB';
}

// Trigger a file download in the browser using a Blob
function downloadBlob(blob, filename) {
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  // Wait a moment then free the URL from memory
  setTimeout(function () { URL.revokeObjectURL(url); }, 1500);
}

// Get the file extension (lowercase) from a filename
function getExtension(filename) {
  return filename.split('.').pop().toLowerCase();
}

// Get the filename without the extension
function getBaseName(filename) {
  const parts = filename.split('.');
  if (parts.length > 1) parts.pop();
  return parts.join('.');
}

// Check if a file is a PDF
function isPdf(file) {
  return file.type === 'application/pdf' || getExtension(file.name) === 'pdf';
}

// Check if a file is a supported image
function isImage(file) {
  return file.type.startsWith('image/') || ['jpg', 'jpeg', 'png', 'webp'].includes(getExtension(file.name));
}

// Show a friendly error message inside a container element.
// It automatically disappears after 8 seconds.
function showError(container, message) {
  // Remove any existing error first
  const existing = container.querySelector('.error-message');
  if (existing) existing.remove();

  const div = document.createElement('div');
  div.className = 'error-message';
  div.innerHTML = `<span class="error-icon">⚠️</span><span>${message}</span>`;
  container.prepend(div);
  setTimeout(function () {
    if (div.parentNode) div.parentNode.removeChild(div);
  }, 8000);
}

// Create a loading state HTML string
function createLoadingHTML(message) {
  const text = message || 'Processing...';
  return `<div class="loading-state">
    <div class="spinner"></div>
    <p>${text}</p>
  </div>`;
}

// Show the result area with a big download button.
// Uses toolState.config for accent color – no "config is not defined" ever again.
function showResultWithDownload(container, filename, stats) {
  // Read accent color from toolState.config (always available after openTool)
  const accent = toolState.config ? toolState.config.accent : '#E53935';

  // Build the stats display if provided
  let statsHTML = '';
  if (stats) {
    statsHTML = '<div class="result-stats">';
    for (const [label, value] of Object.entries(stats)) {
      const isSaved = label.toLowerCase().includes('saved') || label.toLowerCase().includes('reduction');
      statsHTML += `<div class="result-stat">
        <div class="result-stat-label">${label}</div>
        <div class="result-stat-value ${isSaved ? 'saved' : ''}">${value}</div>
      </div>`;
    }
    statsHTML += '</div>';
  }

  container.innerHTML = `
    <div class="result-area">
      <div class="result-success-icon">✅</div>
      <h2 class="result-title">File Ready</h2>
      ${statsHTML}
      <button class="btn-download" onclick="handleDownload('${filename}')" style="background:${accent};">
        <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5"
          stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
          <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/>
          <polyline points="7 10 12 15 17 10"/>
          <line x1="12" y1="15" x2="12" y2="3"/>
        </svg>
        Download ${filename}
      </button>
      <button class="btn-start-again" onclick="openTool('${currentTool}')">↺ Start Again</button>
    </div>`;
}

// Download the processedBlob using the given filename.
// This is called from the Download button in showResultWithDownload.
function handleDownload(filename) {
  if (!processedBlob) {
    alert('No file ready to download. Please process a file first.');
    return;
  }
  downloadBlob(processedBlob, filename);
}

// Parse a page range string like "1-3,5,7-9" into an array of 0-indexed page numbers.
// Input uses 1-based page numbers (as the user sees them).
// Returns { pages: [...], errors: [...] }
function parsePageRanges(rangeStr, totalPages) {
  const result = new Set();
  const errors = [];
  const parts = rangeStr.split(',');

  for (let part of parts) {
    part = part.trim();
    if (!part) continue;

    if (part.includes('-')) {
      const sides = part.split('-');
      const start = parseInt(sides[0].trim());
      const end = parseInt(sides[1].trim());

      if (isNaN(start) || isNaN(end) || start < 1 || end < start) {
        errors.push('"' + part + '" is not a valid range');
        continue;
      }
      if (start > totalPages || end > totalPages) {
        errors.push('"' + part + '" exceeds total pages (' + totalPages + ')');
        continue;
      }
      for (let i = start; i <= end; i++) {
        result.add(i - 1); // Convert to 0-indexed
      }
    } else {
      const num = parseInt(part);
      if (isNaN(num) || num < 1) {
        errors.push('"' + part + '" is not a valid page number');
        continue;
      }
      if (num > totalPages) {
        errors.push('Page ' + num + ' exceeds total pages (' + totalPages + ')');
        continue;
      }
      result.add(num - 1); // Convert to 0-indexed
    }
  }

  return {
    pages: Array.from(result).sort(function (a, b) { return a - b; }),
    errors: errors
  };
}

/* ============================================================
   PDF LIBRARY LOADER
   Loads pdf-lib and pdf.js only when needed (lazy loading).
   This keeps initial page load fast.
   ============================================================ */

let pdfLibLoaded = false;
let pdfJsLoaded = false;

// Load pdf-lib (for creating and editing PDF files)
function loadPdfLib() {
  return new Promise(function (resolve, reject) {
    // If already loaded, just return it
    if (window.PDFLib) {
      resolve(window.PDFLib);
      return;
    }
    const script = document.createElement('script');
    script.src = './lib/pdf-lib.min.js';
    script.onload = function () {
      if (!window.PDFLib) {
        reject(new Error('PDF library loaded but PDFLib is not available. Please refresh the page.'));
        return;
      }
      console.log('pdf-lib loaded successfully');
      resolve(window.PDFLib);
    };
    script.onerror = function () {
      reject(new Error('PDF processing library could not be loaded. Please refresh the page and try again.'));
    };
    document.head.appendChild(script);
  });
}

// Load pdf.js (for rendering PDF pages as images / thumbnails)
function loadPdfJs() {
  return new Promise(function (resolve, reject) {
    if (window.pdfjsLib) {
      resolve(window.pdfjsLib);
      return;
    }
    const script = document.createElement('script');
    script.src = './lib/pdf.min.js';
    script.onload = function () {
      if (!window.pdfjsLib) {
        reject(new Error('PDF renderer loaded but pdfjsLib is not available. Please refresh the page.'));
        return;
      }
      // Point pdf.js to the worker file (must match the version)
      window.pdfjsLib.GlobalWorkerOptions.workerSrc = './lib/pdf.worker.min.js';
      console.log('pdf.js loaded successfully');
      resolve(window.pdfjsLib);
    };
    script.onerror = function () {
      reject(new Error('PDF rendering library could not be loaded. Please refresh the page and try again.'));
    };
    document.head.appendChild(script);
  });
}

// Load JSZip (for creating ZIP files client-side in PDF → Image)
function loadJsZip() {
  return new Promise(function (resolve, reject) {
    if (window.JSZip) {
      resolve(window.JSZip);
      return;
    }
    const script = document.createElement('script');
    script.src = './lib/jszip.min.js';
    script.onload = function () {
      if (!window.JSZip) {
        reject(new Error('ZIP library loaded but JSZip is not available. Please refresh the page.'));
        return;
      }
      console.log('JSZip loaded successfully');
      resolve(window.JSZip);
    };
    script.onerror = function () {
      reject(new Error('ZIP library could not be loaded. Please refresh the page and try again.'));
    };
    document.head.appendChild(script);
  });
}

// Load Mammoth.js (for converting DOCX to HTML)
function loadMammoth() {
  return new Promise(function (resolve, reject) {
    if (window.mammoth) {
      resolve(window.mammoth);
      return;
    }
    const script = document.createElement('script');
    script.src = './lib/mammoth.browser.min.js';
    script.onload = function () {
      if (!window.mammoth) {
        reject(new Error('Mammoth DOCX library loaded but window.mammoth is not available.'));
        return;
      }
      console.log('Mammoth loaded successfully');
      resolve(window.mammoth);
    };
    script.onerror = function () {
      reject(new Error('Could not load Mammoth DOCX library. Please check your connection.'));
    };
    document.head.appendChild(script);
  });
}

// Load docx.js (for creating DOCX documents from JavaScript)
function loadDocx() {
  return new Promise(function (resolve, reject) {
    if (window.docx) {
      resolve(window.docx);
      return;
    }
    const script = document.createElement('script');
    script.src = './lib/docx.umd.min.js';
    script.onload = function () {
      if (!window.docx) {
        reject(new Error('docx library loaded but window.docx is not available.'));
        return;
      }
      console.log('docx loaded successfully');
      resolve(window.docx);
    };
    script.onerror = function () {
      reject(new Error('Could not load docx library. Please check your connection.'));
    };
    document.head.appendChild(script);
  });
}

// Load jsPDF (for client-side PDF document creation)
function loadJsPdf() {
  return new Promise(function (resolve, reject) {
    if (window.jspdf || window.jsPDF) {
      resolve(window.jspdf || { jsPDF: window.jsPDF });
      return;
    }
    const script = document.createElement('script');
    script.src = './lib/jspdf.umd.min.js';
    script.onload = function () {
      const lib = window.jspdf || (window.jsPDF ? { jsPDF: window.jsPDF } : null);
      if (!lib) {
        reject(new Error('jsPDF loaded but window.jspdf is not available.'));
        return;
      }
      console.log('jsPDF loaded successfully');
      resolve(lib);
    };
    script.onerror = function () {
      reject(new Error('Could not load jsPDF library. Please check your connection.'));
    };
    document.head.appendChild(script);
  });
}

// Load html2canvas (for capturing rendered HTML to canvas)
function loadHtml2Canvas() {
  return new Promise(function (resolve, reject) {
    if (window.html2canvas) {
      resolve(window.html2canvas);
      return;
    }
    const script = document.createElement('script');
    script.src = './lib/html2canvas.min.js';
    script.onload = function () {
      if (!window.html2canvas) {
        reject(new Error('html2canvas loaded but window.html2canvas is not available.'));
        return;
      }
      console.log('html2canvas loaded successfully');
      resolve(window.html2canvas);
    };
    script.onerror = function () {
      reject(new Error('Could not load html2canvas library. Please check your connection.'));
    };
    document.head.appendChild(script);
  });
}

// Helper: read a File as an ArrayBuffer (needed by pdf-lib)
function readFileAsArrayBuffer(file) {
  return new Promise(function (resolve, reject) {
    const reader = new FileReader();
    reader.onload = function () { resolve(reader.result); };
    reader.onerror = function () { reject(new Error('Could not read the file "' + file.name + '". The file may be corrupted.')); };
    reader.readAsArrayBuffer(file);
  });
}

// Helper: read a File as a data URL (needed for image display)
function readFileAsDataURL(file) {
  return new Promise(function (resolve, reject) {
    const reader = new FileReader();
    reader.onload = function () { resolve(reader.result); };
    reader.onerror = function () { reject(new Error('Could not read the file "' + file.name + '".')); };
    reader.readAsDataURL(file);
  });
}

// Helper: render a single PDF page to a canvas using pdf.js
// pageIndex is 0-based; scale controls resolution (0.3 = thumbnail, 1.5 = normal)
async function renderPdfPageToCanvas(pdfjsDoc, pageIndex, scale) {
  const page = await pdfjsDoc.getPage(pageIndex + 1); // pdf.js uses 1-based pages
  const viewport = page.getViewport({ scale: scale });
  const canvas = document.createElement('canvas');
  canvas.width = viewport.width;
  canvas.height = viewport.height;
  const ctx = canvas.getContext('2d');
  await page.render({ canvasContext: ctx, viewport: viewport }).promise;
  return canvas;
}

/* ============================================================
   SHARED TOOL HELPERS
   ============================================================ */

// Set up drag-and-drop and click-to-browse for a tool's upload area.
// dropId   = the id of the clickable drop zone element
// inputId  = the id of the hidden <input type="file">
// fileType = 'pdf' | 'image'
// multiple = true if multiple files are allowed
// onFiles  = callback function(files) called with the valid files
function setupToolDropzone(dropId, inputId, fileType, multiple, onFiles) {
  const dropZone = document.getElementById(dropId);
  const input = document.getElementById(inputId);
  if (!dropZone || !input) return;

  // Click the hidden file input when the drop zone is clicked
  dropZone.addEventListener('click', function () { input.click(); });

  // Keyboard support: Enter or Space also opens the file picker
  dropZone.addEventListener('keydown', function (event) {
    if (event.key === 'Enter' || event.key === ' ') {
      event.preventDefault();
      input.click();
    }
  });

  // When the user selects files using the file picker
  input.addEventListener('change', function () {
    const files = validateToolFiles(Array.from(this.files), fileType, multiple);
    if (files.length > 0) { pushToolStep('loaded'); onFiles(files); }
    this.value = ''; // Reset so the same file can be re-selected
  });

  // Drag enter: highlight the drop zone
  dropZone.addEventListener('dragenter', function (event) {
    event.preventDefault();
    dropZone.classList.add('drag-over');
  });

  // Drag over: must prevent default to allow drop
  dropZone.addEventListener('dragover', function (event) {
    event.preventDefault();
  });

  // Drag leave: remove highlight
  dropZone.addEventListener('dragleave', function (event) {
    if (!dropZone.contains(event.relatedTarget)) {
      dropZone.classList.remove('drag-over');
    }
  });

  // Drop: handle the dropped files
  dropZone.addEventListener('drop', function (event) {
    event.preventDefault();
    dropZone.classList.remove('drag-over');
    const files = validateToolFiles(Array.from(event.dataTransfer.files), fileType, multiple);
    if (files.length > 0) { pushToolStep('loaded'); onFiles(files); }
  });
}

// Validate files by type and enforce single/multiple rules
function validateToolFiles(files, fileType, multiple) {
  let valid = [];
  for (const file of files) {
    if (fileType === 'pdf' && !isPdf(file)) {
      alert('"' + file.name + '" is not a PDF file. Please select a PDF.');
      continue;
    }
    if (fileType === 'image' && !isImage(file)) {
      alert('"' + file.name + '" is not a supported image. Please use JPG, PNG, or WebP.');
      continue;
    }
    valid.push(file);
  }
  if (!multiple && valid.length > 1) {
    alert('This tool only accepts one file at a time. Using the first file.');
    valid = [valid[0]];
  }
  return valid;
}

// Render a simple file list inside a container element (used in tool workspaces)
function renderToolFileList(containerId, files, fileType) {
  const container = document.getElementById(containerId);
  if (!container) return;
  container.innerHTML = '';
  files.forEach(function (file) {
    const icon = fileType === 'pdf' ? '📄' : '🖼️';
    const div = document.createElement('div');
    div.className = 'file-item';
    div.innerHTML = `
      <span class="file-item-icon">${icon}</span>
      <span class="file-item-name" title="${file.name}">${file.name}</span>
      <span class="file-item-size">${formatFileSize(file.size)}</span>`;
    container.appendChild(div);
  });
}

// Helper: convert an image data URL to a Blob using a canvas
function convertImageToBlob(dataUrl, mimeType, quality) {
  return new Promise(function (resolve, reject) {
    const img = new Image();
    img.onload = function () {
      const canvas = document.createElement('canvas');
      canvas.width = img.naturalWidth;
      canvas.height = img.naturalHeight;
      const ctx = canvas.getContext('2d');
      if (mimeType === 'image/jpeg') {
        ctx.fillStyle = '#FFFFFF';
        ctx.fillRect(0, 0, canvas.width, canvas.height);
      }
      ctx.drawImage(img, 0, 0);
      canvas.toBlob(function (blob) {
        if (blob) resolve(blob);
        else reject(new Error('Could not convert the image.'));
      }, mimeType, quality);
    };
    img.onerror = function () { reject(new Error('Could not load the image.')); };
    img.src = dataUrl;
  });
}

/* ============================================================
   PAGE THUMBNAIL RENDERER
   Used by Split PDF and Delete Pages to show visual page thumbnails.
   Renders at low resolution for performance.
   ============================================================ */

// Render all pages of a PDF as small thumbnail cards inside a container.
// onPageClick(pageIndex) is called when a thumbnail is clicked.
// Returns the pdfjsDoc so it can be stored for later use.
async function renderPageThumbnails(containerId, file, onPageClick) {
  const container = document.getElementById(containerId);
  if (!container) return null;

  container.innerHTML = createLoadingHTML();

  let pdfjsLib, pdfDoc;
  try {
    pdfjsLib = await loadPdfJs();
    const arrayBuffer = await readFileAsArrayBuffer(file);
    pdfDoc = await pdfjsLib.getDocument({ data: arrayBuffer }).promise;
  } catch (error) {
    container.innerHTML = '';
    showError(container, 'Unable to load PDF pages: ' + error.message);
    return null;
  }

  const pageCount = pdfDoc.numPages;
  container.innerHTML = '';

  // Use a small scale for thumbnails to save memory
  const THUMB_SCALE = 0.35;

  for (let i = 0; i < pageCount; i++) {
    // Create the thumbnail card
    const card = document.createElement('div');
    card.className = 'page-thumb';
    card.dataset.pageIndex = i;
    card.setAttribute('role', 'button');
    card.setAttribute('tabindex', '0');
    card.setAttribute('aria-label', 'Page ' + (i + 1));

    // Render the page canvas
    try {
      const canvas = await renderPdfPageToCanvas(pdfDoc, i, THUMB_SCALE);
      canvas.style.width = '100%';
      canvas.style.height = 'auto';
      canvas.style.display = 'block';
      card.appendChild(canvas);
    } catch (e) {
      // Fallback placeholder if rendering fails
      const placeholder = document.createElement('div');
      placeholder.style.cssText = 'height:90px;display:flex;align-items:center;justify-content:center;font-size:20px;background:#f5f5f7;';
      placeholder.textContent = '📄';
      card.appendChild(placeholder);
    }

    // Page number footer
    const footer = document.createElement('div');
    footer.className = 'page-thumb-footer';
    footer.innerHTML = '<span class="page-thumb-number">' + (i + 1) + '</span>';
    card.appendChild(footer);

    // Click and keyboard selection
    card.addEventListener('click', function () {
      onPageClick(parseInt(this.dataset.pageIndex));
    });
    card.addEventListener('keydown', function (event) {
      if (event.key === 'Enter' || event.key === ' ') {
        event.preventDefault();
        onPageClick(parseInt(this.dataset.pageIndex));
      }
    });

    container.appendChild(card);
  }

  return pdfDoc;
}

// Update the visual selected/unselected state of all thumbnails.
// selectedSet is a Set of 0-indexed page numbers that should appear "selected".
// mode: 'select' (green highlight) or 'delete' (red highlight)
function updateThumbnailSelection(containerId, selectedSet, mode) {
  const container = document.getElementById(containerId);
  if (!container) return;

  const accent = toolState.config ? toolState.config.accent : '#E53935';
  const cards = container.querySelectorAll('.page-thumb');

  cards.forEach(function (card) {
    const pageIndex = parseInt(card.dataset.pageIndex);
    const isSelected = selectedSet.has(pageIndex);

    if (isSelected) {
      card.style.borderColor = accent;
      card.style.boxShadow = '0 0 0 2px ' + accent + '33';
      card.style.background = accent + '10';
      // Add a small indicator badge
      let badge = card.querySelector('.thumb-badge');
      if (!badge) {
        badge = document.createElement('div');
        badge.className = 'thumb-badge';
        badge.style.cssText = 'position:absolute;top:5px;right:5px;width:18px;height:18px;border-radius:50%;display:flex;align-items:center;justify-content:center;font-size:11px;font-weight:700;color:white;background:' + accent + ';';
        card.style.position = 'relative';
        card.appendChild(badge);
      }
      badge.textContent = mode === 'delete' ? '✕' : '✓';
    } else {
      card.style.borderColor = '';
      card.style.boxShadow = '';
      card.style.background = '';
      const badge = card.querySelector('.thumb-badge');
      if (badge) badge.remove();
    }
  });
}

/* ============================================================
   TOOL: MERGE PDF
   Combines multiple PDF files into one.
   Files accumulate across multiple picks — nothing is lost
   when the user clicks "Add More Files" a second time.
   The merge order is always the exact order shown in the list.
   ============================================================ */

function renderMergePdf(container) {
  const accent = toolState.config.accent;

  // This array holds ALL selected PDFs in the exact order the user added them.
  // We never replace it — we only push() new files onto it.
  toolState.mergeFiles = [];

  container.innerHTML = `
    <div class="info-box">Add two or more PDF files. Use ↑ ↓ to reorder. The merged PDF will follow this exact order.</div>

    <div class="tool-upload" id="mergeDrop" tabindex="0" role="button" aria-label="Upload PDF files">
      <span class="upload-label">📁 Add PDF Files</span>
      <p>Drag &amp; drop PDFs here, or click to browse</p>
      <input type="file" id="mergeInput" multiple accept=".pdf" />
    </div>

    <div id="mergeFileListWrap" style="display:none; margin-bottom:12px;">
      <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:8px;">
        <span id="mergeFileCount" style="font-size:13px;font-weight:600;color:var(--text-secondary);"></span>
        <div style="display:flex;gap:8px;">
          <button class="btn-add-more" id="mergeAddMoreBtn" onclick="mergePickMore()" style="color:${accent};">
            + Add More Files
          </button>
          <button class="btn-clear-all-files" onclick="mergeClearAll()" style="color:var(--text-secondary);">
            Clear All
          </button>
        </div>
      </div>
      <ul id="mergeOrderedList" class="merge-file-list"></ul>
    </div>

    <button class="btn-process" id="mergePdfBtn" disabled onclick="processMergePdf()" style="background:${accent};">
      Merge PDFs
    </button>
    <div id="mergeResult"></div>`;

  // Hidden secondary input for "Add More Files" (avoids re-triggering the dropzone)
  const moreInput = document.createElement('input');
  moreInput.type = 'file';
  moreInput.id = 'mergeMoreInput';
  moreInput.multiple = true;
  moreInput.accept = '.pdf';
  moreInput.style.display = 'none';
  moreInput.addEventListener('change', function () {
    const newFiles = validateToolFiles(Array.from(this.files), 'pdf', true);
    if (newFiles.length > 0) mergeAddFiles(newFiles);
    this.value = '';
  });
  container.appendChild(moreInput);

  // Main drop zone: adds files to the accumulator
  setupToolDropzone('mergeDrop', 'mergeInput', 'pdf', true, function (files) {
    mergeAddFiles(files);
  });
}

// Open the "Add More Files" secondary picker
function mergePickMore() {
  const input = document.getElementById('mergeMoreInput');
  if (input) input.click();
}

// Add files to the ordered accumulator and refresh the list UI
function mergeAddFiles(newFiles) {
  // Push each new file onto the end of the ordered array
  newFiles.forEach(function (file) {
    toolState.mergeFiles.push(file);
  });
  renderMergeFileList();
}

// Remove one file from the list by its current index
function mergeRemoveFile(index) {
  toolState.mergeFiles.splice(index, 1);
  renderMergeFileList();
}

// Move a file up in the list (earlier in merge order)
function mergeMoveUp(index) {
  if (index === 0) return;
  const tmp = toolState.mergeFiles[index - 1];
  toolState.mergeFiles[index - 1] = toolState.mergeFiles[index];
  toolState.mergeFiles[index] = tmp;
  renderMergeFileList();
}

// Move a file down in the list (later in merge order)
function mergeMoveDown(index) {
  const files = toolState.mergeFiles;
  if (index === files.length - 1) return;
  const tmp = files[index + 1];
  files[index + 1] = files[index];
  files[index] = tmp;
  renderMergeFileList();
}

// Clear all selected files
function mergeClearAll() {
  toolState.mergeFiles = [];
  renderMergeFileList();
}

// Re-render the file list UI to match the current toolState.mergeFiles array.
// The UI order and the array order are always identical.
function renderMergeFileList() {
  const files = toolState.mergeFiles;
  const wrap = document.getElementById('mergeFileListWrap');
  const list = document.getElementById('mergeOrderedList');
  const countEl = document.getElementById('mergeFileCount');
  const mergeBtn = document.getElementById('mergePdfBtn');
  const dropZone = document.getElementById('mergeDrop');

  if (!wrap || !list) return;

  if (files.length === 0) {
    wrap.style.display = 'none';
    if (dropZone) dropZone.style.display = '';
    if (mergeBtn) mergeBtn.disabled = true;
    return;
  }

  // Keep the drop zone always visible — users can still drag or click to add more
  if (dropZone) dropZone.style.display = '';
  wrap.style.display = 'block';
  countEl.textContent = files.length + ' PDF' + (files.length !== 1 ? 's' : '') + ' selected';
  mergeBtn.disabled = files.length < 2;

  list.innerHTML = '';
  files.forEach(function (file, index) {
    const li = document.createElement('li');
    li.className = 'merge-file-item';
    li.innerHTML = `
      <span class="merge-file-order">${index + 1}</span>
      <span class="file-item-icon">📄</span>
      <span class="file-item-name" title="${file.name}">${file.name}</span>
      <span class="file-item-size">${formatFileSize(file.size)}</span>
      <div class="merge-file-actions">
        <button class="merge-btn-order" onclick="mergeMoveUp(${index})"
          ${index === 0 ? 'disabled' : ''} title="Move up" aria-label="Move up">↑</button>
        <button class="merge-btn-order" onclick="mergeMoveDown(${index})"
          ${index === files.length - 1 ? 'disabled' : ''} title="Move down" aria-label="Move down">↓</button>
        <button class="merge-btn-remove" onclick="mergeRemoveFile(${index})"
          title="Remove" aria-label="Remove file">×</button>
      </div>`;
    list.appendChild(li);
  });
}

async function processMergePdf() {
  // Use the ordered array exactly as-is — the UI order IS the merge order
  const files = toolState.mergeFiles;
  if (!files || files.length < 2) {
    alert('Please add at least 2 PDF files to merge.');
    return;
  }

  const resultDiv = document.getElementById('mergeResult');
  resultDiv.innerHTML = createLoadingHTML();
  document.getElementById('mergePdfBtn').disabled = true;

  try {
    const PDFLib = await loadPdfLib();
    const { PDFDocument } = PDFLib;

    const mergedPdf = await PDFDocument.create();

    // Process files in the exact order stored in the array (= the order shown in the UI)
    for (let i = 0; i < files.length; i++) {
      const file = files[i];
      let arrayBuffer;
      try {
        arrayBuffer = await readFileAsArrayBuffer(file);
      } catch (e) {
        throw new Error('Could not read "' + file.name + '". The file may be corrupted.');
      }

      let srcDoc;
      try {
        srcDoc = await PDFDocument.load(arrayBuffer, { ignoreEncryption: true });
      } catch (e) {
        throw new Error('"' + file.name + '" could not be opened. It may be password-protected or corrupted.');
      }

      const copiedPages = await mergedPdf.copyPages(srcDoc, srcDoc.getPageIndices());
      copiedPages.forEach(function (page) { mergedPdf.addPage(page); });
    }

    const pdfBytes = await mergedPdf.save();
    processedBlob = new Blob([pdfBytes], { type: 'application/pdf' });

    showResultWithDownload(resultDiv, 'merged.pdf', {
      'Files Merged': files.length,
      'Total Pages': mergedPdf.getPageCount(),
      'Output Size': formatFileSize(processedBlob.size)
    });

  } catch (error) {
    console.error('Merge PDF error:', error);
    resultDiv.innerHTML = '';
    showError(resultDiv, error.message || 'Something went wrong while merging. Please try another file.');
    document.getElementById('mergePdfBtn').disabled = false;
  }
}


/* ============================================================
   TOOL: SPLIT PDF
   Extracts pages into separate PDFs, with visual thumbnail selection
   ============================================================ */

function renderSplitPdf(container) {
  const accent = toolState.config.accent;
  container.innerHTML = `
    <div class="info-box">Upload a PDF, then select pages visually or enter ranges like <strong>1-5, 8, 10-12</strong>.</div>
    <div class="tool-upload" id="splitDrop" tabindex="0" role="button" aria-label="Upload PDF file">
      <span class="upload-label">📄 Select PDF File</span>
      <p>Drag &amp; drop your PDF here, or click to browse</p>
      <input type="file" id="splitInput" accept=".pdf" />
    </div>
    <div id="splitFileInfo" style="margin-bottom:12px;"></div>

    <div id="splitPageSection" style="display:none;">
      <div class="tool-options" style="margin-bottom:16px;">
        <div class="option-group">
          <label class="option-label" for="splitRanges">Page Ranges (one range per line)</label>
          <textarea class="option-input" id="splitRanges" rows="3"
            placeholder="1-5&#10;8&#10;10-12"
            oninput="onSplitRangeInput()"
            style="resize:vertical;font-family:inherit;"></textarea>
          <p style="font-size:12px;color:var(--text-secondary);margin-top:6px;" id="splitRangeHint">
            Each line creates a separate output PDF. Click thumbnails to select/deselect pages.
          </p>
        </div>
      </div>

      <h3 style="font-size:14px;font-weight:600;color:var(--text-secondary);margin-bottom:10px;text-transform:uppercase;letter-spacing:0.5px;">
        Pages — click to select
      </h3>
      <div class="pages-grid" id="splitThumbGrid"></div>
    </div>

    <button class="btn-process" id="splitBtn" disabled onclick="processSplitPdf()" style="background:${accent};">
      Split PDF
    </button>
    <div id="splitResult"></div>`;

  // Selected pages for the current range line (used for thumbnail highlighting)
  toolState.splitSelectedPages = new Set();
  toolState.splitManuallySelected = new Set(); // Pages toggled by clicking thumbnails

  setupToolDropzone('splitDrop', 'splitInput', 'pdf', false, async function (files) {
    toolState.splitFile = files[0];
    document.getElementById('splitPageSection').style.display = 'block';
    document.getElementById('splitBtn').disabled = false;

    // Show file info while thumbnails load
    document.getElementById('splitFileInfo').innerHTML =
      `<div class="file-item"><span class="file-item-icon">📄</span>
       <span class="file-item-name">${files[0].name}</span>
       <span class="file-item-size">${formatFileSize(files[0].size)}</span></div>`;

    // Render page thumbnails; clicking a thumbnail toggles it in/out of the range
    const pdfDoc = await renderPageThumbnails('splitThumbGrid', files[0], function (pageIndex) {
      onSplitThumbClick(pageIndex);
    });

    if (pdfDoc) {
      toolState.splitPdfDoc = pdfDoc;
      toolState.splitPageCount = pdfDoc.numPages;

      // Update file info with page count
      document.getElementById('splitFileInfo').innerHTML =
        `<div class="file-item"><span class="file-item-icon">📄</span>
         <span class="file-item-name">${files[0].name}</span>
         <span class="file-item-size">${pdfDoc.numPages} pages &middot; ${formatFileSize(files[0].size)}</span></div>`;
    }
  });
}

// Called when a thumbnail is clicked – toggles that page in the manual selection set
function onSplitThumbClick(pageIndex) {
  if (toolState.splitManuallySelected.has(pageIndex)) {
    toolState.splitManuallySelected.delete(pageIndex);
  } else {
    toolState.splitManuallySelected.add(pageIndex);
  }

  // Also update the text range input to reflect clicked pages
  const sorted = Array.from(toolState.splitManuallySelected).sort(function (a, b) { return a - b; });
  document.getElementById('splitRanges').value = sorted.map(function (p) { return p + 1; }).join(',');

  // Merge manual + range selections for display
  mergeSplitSelections();
}

// Called when the range text input changes – parse ranges and update thumbnails
function onSplitRangeInput() {
  const rangeStr = document.getElementById('splitRanges').value.trim();
  const totalPages = toolState.splitPageCount || 999;

  if (!rangeStr) {
    toolState.splitManuallySelected = new Set();
    toolState.splitSelectedPages = new Set();
    updateThumbnailSelection('splitThumbGrid', new Set(), 'select');
    return;
  }

  // Parse all lines together for preview highlighting
  const allLines = rangeStr.split('\n').join(',');
  const { pages, errors } = parsePageRanges(allLines, totalPages);

  const hintEl = document.getElementById('splitRangeHint');
  if (errors.length > 0) {
    hintEl.textContent = '⚠️ ' + errors[0];
    hintEl.style.color = '#C62828';
  } else {
    hintEl.textContent = pages.length + ' page(s) selected across all ranges.';
    hintEl.style.color = '';
  }

  toolState.splitSelectedPages = new Set(pages);
  // Keep manual selection in sync
  toolState.splitManuallySelected = new Set(pages);
  updateThumbnailSelection('splitThumbGrid', toolState.splitSelectedPages, 'select');
}

// Combine manual clicks + text input selections
function mergeSplitSelections() {
  const combined = new Set([
    ...toolState.splitSelectedPages,
    ...toolState.splitManuallySelected
  ]);
  updateThumbnailSelection('splitThumbGrid', combined, 'select');
}

async function processSplitPdf() {
  const file = toolState.splitFile;
  const rangeText = document.getElementById('splitRanges').value.trim();
  const totalPages = toolState.splitPageCount || 999;

  if (!file) return;

  // Decide what pages to use: text ranges if provided, else manually clicked pages
  let rangesToProcess = [];

  if (rangeText) {
    // Each line = one output file
    rangesToProcess = rangeText.split('\n').filter(function (l) { return l.trim(); });
  } else if (toolState.splitManuallySelected.size > 0) {
    // All manually selected pages → one output file
    const selected = Array.from(toolState.splitManuallySelected).sort(function (a, b) { return a - b; });
    rangesToProcess = [selected.map(function (p) { return p + 1; }).join(',')];
  } else {
    alert('Please enter a page range or click pages to select them.');
    return;
  }

  const resultDiv = document.getElementById('splitResult');
  resultDiv.innerHTML = createLoadingHTML();
  document.getElementById('splitBtn').disabled = true;

  try {
    const PDFLib = await loadPdfLib();
    const { PDFDocument } = PDFLib;

    const arrayBuffer = await readFileAsArrayBuffer(file);
    let srcDoc;
    try {
      srcDoc = await PDFDocument.load(arrayBuffer, { ignoreEncryption: true });
    } catch (e) {
      throw new Error('Unable to open this PDF. It may be password-protected or corrupted.');
    }

    const realTotal = srcDoc.getPageCount();
    const outputFiles = [];

    for (let i = 0; i < rangesToProcess.length; i++) {
      const { pages, errors } = parsePageRanges(rangesToProcess[i], realTotal);
      if (errors.length > 0) {
        throw new Error('Invalid range on line ' + (i + 1) + ': ' + errors[0]);
      }
      if (pages.length === 0) continue;

      const newDoc = await PDFDocument.create();
      const copiedPages = await newDoc.copyPages(srcDoc, pages);
      copiedPages.forEach(function (p) { newDoc.addPage(p); });
      const pdfBytes = await newDoc.save();
      const blob = new Blob([pdfBytes], { type: 'application/pdf' });
      outputFiles.push({ blob: blob, name: 'split-' + (i + 1) + '.pdf', size: blob.size });
    }

    if (outputFiles.length === 0) {
      throw new Error('No pages were extracted. Please check your page selections.');
    }

    if (outputFiles.length === 1) {
      // Single output: simple download
      processedBlob = outputFiles[0].blob;
      showResultWithDownload(resultDiv, outputFiles[0].name, {
        'Output Size': formatFileSize(outputFiles[0].blob.size)
      });
    } else {
      // Multiple outputs: show a list with individual download buttons
      toolState.splitOutputFiles = outputFiles;
      const accent = toolState.config.accent;
      resultDiv.innerHTML = `
        <div class="result-area">
          <div class="result-success-icon">✅</div>
          <h2 class="result-title">${outputFiles.length} Files Ready</h2>
          <div class="result-files-list">
            ${outputFiles.map(function (f, i) {
              return `<div class="result-file-item">
                <span class="file-item-icon">📄</span>
                <span class="result-file-name">${f.name}</span>
                <span class="file-item-size">${formatFileSize(f.size)}</span>
                <button class="btn-download-single" onclick="downloadSplitFile(${i})" style="color:${accent};">Download</button>
              </div>`;
            }).join('')}
          </div>
          <button class="btn-start-again" onclick="openTool('split-pdf')">↺ Start Again</button>
        </div>`;
    }

  } catch (error) {
    console.error('Split PDF error:', error);
    resultDiv.innerHTML = '';
    showError(resultDiv, error.message || 'Something went wrong while splitting. Please try again.');
    document.getElementById('splitBtn').disabled = false;
  }
}

function downloadSplitFile(index) {
  const files = toolState.splitOutputFiles;
  if (files && files[index]) {
    downloadBlob(files[index].blob, files[index].name);
  }
}

/* ============================================================
   TOOL: DELETE PAGES
   Removes specific pages; shows visual thumbnails that highlight
   which pages will be deleted as the user types a range
   ============================================================ */

function renderDeletePages(container) {
  const accent = toolState.config.accent;
  container.innerHTML = `
    <div class="info-box">Upload a PDF, then enter page ranges to delete (e.g., <strong>2-5, 8</strong>). Selected pages are highlighted in the preview.</div>
    <div class="tool-upload" id="deleteDrop" tabindex="0" role="button" aria-label="Upload PDF file">
      <span class="upload-label">📄 Select PDF File</span>
      <p>Drag &amp; drop your PDF here, or click to browse</p>
      <input type="file" id="deleteInput" accept=".pdf" />
    </div>
    <div id="deleteFileInfo" style="margin-bottom:12px;"></div>

    <div id="deletePageSection" style="display:none;">
      <div class="tool-options" style="margin-bottom:16px;">
        <div class="option-group">
          <label class="option-label" for="deleteRanges">Pages to Delete</label>
          <input type="text" class="option-input" id="deleteRanges"
            placeholder="e.g. 2-5,8,10-12"
            oninput="onDeleteRangeInput()" />
          <p style="font-size:12px;color:var(--text-secondary);margin-top:6px;" id="deleteRangeHint">
            Enter page numbers to delete. You can also click thumbnails to select pages.
          </p>
        </div>
      </div>

      <h3 style="font-size:14px;font-weight:600;color:var(--text-secondary);margin-bottom:10px;text-transform:uppercase;letter-spacing:0.5px;">
        Pages — click to mark for deletion
      </h3>
      <div class="pages-grid" id="deleteThumbGrid"></div>
    </div>

    <button class="btn-process" id="deleteBtn" disabled onclick="processDeletePages()" style="background:${accent};">
      Delete Selected Pages
    </button>
    <div id="deleteResult"></div>`;

  toolState.deleteMarkedPages = new Set(); // 0-indexed pages marked for deletion

  setupToolDropzone('deleteDrop', 'deleteInput', 'pdf', false, async function (files) {
    toolState.deleteFile = files[0];
    document.getElementById('deletePageSection').style.display = 'block';
    document.getElementById('deleteBtn').disabled = false;

    document.getElementById('deleteFileInfo').innerHTML =
      `<div class="file-item"><span class="file-item-icon">📄</span>
       <span class="file-item-name">${files[0].name}</span>
       <span class="file-item-size">${formatFileSize(files[0].size)}</span></div>`;

    const pdfDoc = await renderPageThumbnails('deleteThumbGrid', files[0], function (pageIndex) {
      onDeleteThumbClick(pageIndex);
    });

    if (pdfDoc) {
      toolState.deletePdfDoc = pdfDoc;
      toolState.deletePageCount = pdfDoc.numPages;

      document.getElementById('deleteFileInfo').innerHTML =
        `<div class="file-item"><span class="file-item-icon">📄</span>
         <span class="file-item-name">${files[0].name}</span>
         <span class="file-item-size">${pdfDoc.numPages} pages &middot; ${formatFileSize(files[0].size)}</span></div>`;

      document.getElementById('deleteRangeHint').textContent =
        'Total pages: ' + pdfDoc.numPages + '. Enter pages to delete, or click thumbnails.';
    }
  });
}

// Called when user clicks a thumbnail — toggles that page as marked-for-deletion
function onDeleteThumbClick(pageIndex) {
  if (toolState.deleteMarkedPages.has(pageIndex)) {
    toolState.deleteMarkedPages.delete(pageIndex);
  } else {
    toolState.deleteMarkedPages.add(pageIndex);
  }

  // Sync the text input to show the clicked pages
  const sorted = Array.from(toolState.deleteMarkedPages).sort(function (a, b) { return a - b; });
  document.getElementById('deleteRanges').value = sorted.map(function (p) { return p + 1; }).join(',');

  updateDeleteHint();
  updateThumbnailSelection('deleteThumbGrid', toolState.deleteMarkedPages, 'delete');
}

// Called when the range text input changes – parse and highlight thumbnails
function onDeleteRangeInput() {
  const rangeStr = document.getElementById('deleteRanges').value.trim();
  const totalPages = toolState.deletePageCount || 999;

  if (!rangeStr) {
    toolState.deleteMarkedPages = new Set();
    updateThumbnailSelection('deleteThumbGrid', new Set(), 'delete');
    updateDeleteHint();
    return;
  }

  const { pages, errors } = parsePageRanges(rangeStr, totalPages);
  toolState.deleteMarkedPages = new Set(pages);
  updateThumbnailSelection('deleteThumbGrid', toolState.deleteMarkedPages, 'delete');

  const hintEl = document.getElementById('deleteRangeHint');
  if (errors.length > 0) {
    hintEl.textContent = '⚠️ ' + errors[0];
    hintEl.style.color = '#C62828';
  } else {
    updateDeleteHint();
    hintEl.style.color = '';
  }
}

function updateDeleteHint() {
  const hintEl = document.getElementById('deleteRangeHint');
  if (!hintEl) return;
  const totalPages = toolState.deletePageCount || 0;
  const markedCount = toolState.deleteMarkedPages ? toolState.deleteMarkedPages.size : 0;
  const remaining = totalPages - markedCount;
  if (markedCount > 0) {
    hintEl.textContent = markedCount + ' page(s) will be deleted. ' + remaining + ' will remain.';
    hintEl.style.color = '';
  } else {
    hintEl.textContent = 'Total pages: ' + totalPages + '. Enter pages to delete, or click thumbnails.';
    hintEl.style.color = '';
  }
}

async function processDeletePages() {
  const file = toolState.deleteFile;
  const markedPages = toolState.deleteMarkedPages;

  if (!file) return;
  if (!markedPages || markedPages.size === 0) {
    alert('Please select at least one page to delete.');
    return;
  }

  const resultDiv = document.getElementById('deleteResult');
  resultDiv.innerHTML = createLoadingHTML();
  document.getElementById('deleteBtn').disabled = true;

  try {
    const PDFLib = await loadPdfLib();
    const { PDFDocument } = PDFLib;

    const arrayBuffer = await readFileAsArrayBuffer(file);
    let srcDoc;
    try {
      srcDoc = await PDFDocument.load(arrayBuffer, { ignoreEncryption: true });
    } catch (e) {
      throw new Error('Unable to open this PDF. It may be password-protected or corrupted.');
    }

    const totalPages = srcDoc.getPageCount();

    if (markedPages.size >= totalPages) {
      throw new Error('You cannot delete all pages from a PDF.');
    }

    // Build list of pages to KEEP (everything that is NOT marked for deletion)
    const pagesToKeep = [];
    for (let i = 0; i < totalPages; i++) {
      if (!markedPages.has(i)) {
        pagesToKeep.push(i);
      }
    }

    const newDoc = await PDFDocument.create();
    const copiedPages = await newDoc.copyPages(srcDoc, pagesToKeep);
    copiedPages.forEach(function (p) { newDoc.addPage(p); });

    const pdfBytes = await newDoc.save();
    processedBlob = new Blob([pdfBytes], { type: 'application/pdf' });

    const baseName = getBaseName(file.name);
    showResultWithDownload(resultDiv, baseName + '-edited.pdf', {
      'Original Pages': totalPages,
      'Deleted Pages': markedPages.size,
      'Remaining Pages': pagesToKeep.length,
      'Output Size': formatFileSize(processedBlob.size)
    });

  } catch (error) {
    console.error('Delete Pages error:', error);
    resultDiv.innerHTML = '';
    showError(resultDiv, error.message || 'Something went wrong. Please try again.');
    document.getElementById('deleteBtn').disabled = false;
  }
}

/* ============================================================
   TOOL: ORGANIZE PDF
   Reorder, rotate, delete pages with visual drag-and-drop thumbnails
   ============================================================ */

function renderOrganizePdf(container) {
  const accent = toolState.config.accent;
  container.innerHTML = `
    <div class="info-box">Drag thumbnails to reorder pages. Use the rotate (↻) and delete (×) buttons on each page.</div>
    <div class="tool-upload" id="orgDrop" tabindex="0" role="button" aria-label="Upload PDF file">
      <span class="upload-label">📄 Select PDF File</span>
      <p>Drag &amp; drop your PDF here, or click to browse</p>
      <input type="file" id="orgInput" accept=".pdf" />
    </div>
    <div class="pages-grid" id="orgPageGrid" style="margin-bottom:16px;"></div>
    <button class="btn-process" id="orgBtn" disabled onclick="processOrganizePdf()" style="background:${accent};">
      Save Organized PDF
    </button>
    <div id="orgResult"></div>`;

  setupToolDropzone('orgDrop', 'orgInput', 'pdf', false, async function (files) {
    toolState.orgFile = files[0];
    await loadOrgThumbnails(files[0]);
    document.getElementById('orgBtn').disabled = false;
  });
}

async function loadOrgThumbnails(file) {
  const grid = document.getElementById('orgPageGrid');
  grid.innerHTML = createLoadingHTML();

  try {
    const pdfjsLib = await loadPdfJs();
    const arrayBuffer = await readFileAsArrayBuffer(file);
    const pdfDoc = await pdfjsLib.getDocument({ data: arrayBuffer }).promise;
    const pageCount = pdfDoc.numPages;

    // Build the page order array: each entry has the original pageIndex and current rotation
    toolState.orgPages = [];
    for (let i = 0; i < pageCount; i++) {
      toolState.orgPages.push({ pageIndex: i, rotation: 0 });
    }

    // Load pdf-lib too for saving later
    toolState.orgPdfLib = await loadPdfLib();
    toolState.orgPdfJsDoc = pdfDoc;

    await renderOrgGrid();

  } catch (error) {
    console.error('Organize PDF load error:', error);
    const grid = document.getElementById('orgPageGrid');
    grid.innerHTML = '';
    showError(grid, 'Unable to load PDF pages: ' + error.message);
  }
}

async function renderOrgGrid() {
  const grid = document.getElementById('orgPageGrid');
  if (!grid) return;
  grid.innerHTML = '';

  const pages = toolState.orgPages;
  const pdfDoc = toolState.orgPdfJsDoc;

  for (let i = 0; i < pages.length; i++) {
    const pageData = pages[i];
    const thumb = document.createElement('div');
    thumb.className = 'page-thumb';
    thumb.dataset.index = i;
    thumb.draggable = true;

    // Render the page canvas (with rotation applied)
    try {
      const page = await pdfDoc.getPage(pageData.pageIndex + 1);
      const scale = 0.35;
      const viewport = page.getViewport({ scale: scale, rotation: pageData.rotation });
      const canvas = document.createElement('canvas');
      canvas.width = viewport.width;
      canvas.height = viewport.height;
      canvas.style.width = '100%';
      canvas.style.height = 'auto';
      canvas.style.display = 'block';
      await page.render({ canvasContext: canvas.getContext('2d'), viewport: viewport }).promise;
      thumb.appendChild(canvas);
    } catch (e) {
      const ph = document.createElement('div');
      ph.style.cssText = 'height:90px;display:flex;align-items:center;justify-content:center;font-size:20px;background:#f5f5f7;';
      ph.textContent = '📄';
      thumb.appendChild(ph);
    }

    // Footer with page number and action buttons
    const footer = document.createElement('div');
    footer.className = 'page-thumb-footer';
    footer.innerHTML = `
      <span class="page-thumb-number">Page ${i + 1}</span>
      <div class="page-thumb-actions">
        <button class="page-thumb-btn" onclick="orgRotatePage(${i})" title="Rotate" aria-label="Rotate page">↻</button>
        <button class="page-thumb-btn" onclick="orgDeletePage(${i})" title="Delete" aria-label="Delete page" style="color:#E53935;">×</button>
      </div>`;
    thumb.appendChild(footer);

    // Drag-and-drop reordering
    thumb.addEventListener('dragstart', function () {
      toolState.orgDragFrom = parseInt(this.dataset.index);
      this.classList.add('dragging');
    });
    thumb.addEventListener('dragend', function () {
      this.classList.remove('dragging');
    });
    thumb.addEventListener('dragover', function (event) {
      event.preventDefault();
      this.classList.add('drag-over-page');
    });
    thumb.addEventListener('dragleave', function () {
      this.classList.remove('drag-over-page');
    });
    thumb.addEventListener('drop', function (event) {
      event.preventDefault();
      this.classList.remove('drag-over-page');
      const from = toolState.orgDragFrom;
      const to = parseInt(this.dataset.index);
      if (from !== to) {
        const moved = toolState.orgPages.splice(from, 1)[0];
        toolState.orgPages.splice(to, 0, moved);
        renderOrgGrid();
      }
    });

    grid.appendChild(thumb);
  }
}

function orgRotatePage(index) {
  toolState.orgPages[index].rotation = (toolState.orgPages[index].rotation + 90) % 360;
  renderOrgGrid();
}

function orgDeletePage(index) {
  if (toolState.orgPages.length <= 1) {
    alert('You cannot delete the only remaining page.');
    return;
  }
  toolState.orgPages.splice(index, 1);
  renderOrgGrid();
}

async function processOrganizePdf() {
  const resultDiv = document.getElementById('orgResult');
  resultDiv.innerHTML = createLoadingHTML();
  document.getElementById('orgBtn').disabled = true;

  try {
    const PDFLib = toolState.orgPdfLib;
    if (!PDFLib) throw new Error('PDF library not loaded. Please refresh the page.');

    const { PDFDocument, degrees } = PDFLib;

    const arrayBuffer = await readFileAsArrayBuffer(toolState.orgFile);
    const srcDoc = await PDFDocument.load(arrayBuffer, { ignoreEncryption: true });
    const newDoc = await PDFDocument.create();

    for (const pageData of toolState.orgPages) {
      const [copiedPage] = await newDoc.copyPages(srcDoc, [pageData.pageIndex]);
      if (pageData.rotation !== 0) {
        copiedPage.setRotation(degrees(pageData.rotation));
      }
      newDoc.addPage(copiedPage);
    }

    const pdfBytes = await newDoc.save();
    processedBlob = new Blob([pdfBytes], { type: 'application/pdf' });

    const baseName = getBaseName(toolState.orgFile.name);
    showResultWithDownload(resultDiv, baseName + '-organized.pdf', {
      'Pages': toolState.orgPages.length,
      'Output Size': formatFileSize(processedBlob.size)
    });

  } catch (error) {
    console.error('Organize PDF error:', error);
    resultDiv.innerHTML = '';
    showError(resultDiv, error.message || 'Something went wrong. Please try again.');
    document.getElementById('orgBtn').disabled = false;
  }
}

/* ============================================================
   TOOL: ROTATE PDF
   ============================================================ */

function renderRotatePdf(container) {
  const accent = toolState.config.accent;
  container.innerHTML = `
    <div class="tool-upload" id="rotateDrop" tabindex="0" role="button" aria-label="Upload PDF file">
      <span class="upload-label">📄 Select PDF File</span>
      <p>Drag &amp; drop your PDF here, or click to browse</p>
      <input type="file" id="rotateInput" accept=".pdf" />
    </div>
    <div id="rotateFileInfo" style="margin-bottom:16px;"></div>
    <div class="tool-options" id="rotateOptions" style="display:none;">
      <div class="option-group">
        <label class="option-label">Rotation</label>
        <div class="btn-group">
          <button class="btn-choice active" onclick="selectRotation(this, 90)">90° Clockwise</button>
          <button class="btn-choice" onclick="selectRotation(this, 180)">180°</button>
          <button class="btn-choice" onclick="selectRotation(this, 270)">90° Counter-clockwise</button>
        </div>
      </div>
      <div class="option-group">
        <label class="option-label">Apply To</label>
        <div class="btn-group">
          <button class="btn-choice active" onclick="selectRotateApply(this, 'all')">All Pages</button>
          <button class="btn-choice" onclick="selectRotateApply(this, 'odd')">Odd Pages</button>
          <button class="btn-choice" onclick="selectRotateApply(this, 'even')">Even Pages</button>
          <button class="btn-choice" onclick="selectRotateApply(this, 'first')">First Page Only</button>
        </div>
      </div>
    </div>
    <button class="btn-process" id="rotateBtn" disabled onclick="processRotatePdf()" style="background:${accent};">
      Rotate PDF
    </button>
    <div id="rotateResult"></div>`;

  toolState.rotateDeg = 90;
  toolState.rotateApply = 'all';

  setupToolDropzone('rotateDrop', 'rotateInput', 'pdf', false, async function (files) {
    toolState.rotateFile = files[0];
    document.getElementById('rotateOptions').style.display = 'block';
    document.getElementById('rotateBtn').disabled = false;

    try {
      const PDFLib = await loadPdfLib();
      const buf = await readFileAsArrayBuffer(files[0]);
      const doc = await PDFLib.PDFDocument.load(buf, { ignoreEncryption: true });
      const count = doc.getPageCount();
      document.getElementById('rotateFileInfo').innerHTML =
        `<div class="file-item"><span class="file-item-icon">📄</span>
         <span class="file-item-name">${files[0].name}</span>
         <span class="file-item-size">${count} pages &middot; ${formatFileSize(files[0].size)}</span></div>`;
    } catch (e) {
      document.getElementById('rotateFileInfo').innerHTML =
        `<div class="file-item"><span class="file-item-icon">📄</span>
         <span class="file-item-name">${files[0].name}</span>
         <span class="file-item-size">${formatFileSize(files[0].size)}</span></div>`;
    }
  });
}

function selectRotation(button, deg) {
  document.querySelectorAll('#rotateOptions .btn-group:first-of-type .btn-choice').forEach(function (b) { b.classList.remove('active'); });
  button.classList.add('active');
  toolState.rotateDeg = deg;
}

function selectRotateApply(button, mode) {
  document.querySelectorAll('#rotateOptions .btn-group:last-of-type .btn-choice').forEach(function (b) { b.classList.remove('active'); });
  button.classList.add('active');
  toolState.rotateApply = mode;
}

async function processRotatePdf() {
  const file = toolState.rotateFile;
  if (!file) return;

  const resultDiv = document.getElementById('rotateResult');
  resultDiv.innerHTML = createLoadingHTML();
  document.getElementById('rotateBtn').disabled = true;

  try {
    const PDFLib = await loadPdfLib();
    const { PDFDocument, degrees } = PDFLib;

    const arrayBuffer = await readFileAsArrayBuffer(file);
    const pdfDoc = await PDFDocument.load(arrayBuffer, { ignoreEncryption: true });
    const pages = pdfDoc.getPages();
    const rotDeg = toolState.rotateDeg;
    const applyMode = toolState.rotateApply;

    pages.forEach(function (page, i) {
      let shouldRotate = false;
      if (applyMode === 'all')   shouldRotate = true;
      if (applyMode === 'odd')   shouldRotate = (i % 2 === 0); // 0-indexed: i=0 is page 1 (odd)
      if (applyMode === 'even')  shouldRotate = (i % 2 === 1);
      if (applyMode === 'first') shouldRotate = (i === 0);

      if (shouldRotate) {
        const current = page.getRotation().angle;
        page.setRotation(degrees((current + rotDeg) % 360));
      }
    });

    const pdfBytes = await pdfDoc.save();
    processedBlob = new Blob([pdfBytes], { type: 'application/pdf' });

    const baseName = getBaseName(file.name);
    showResultWithDownload(resultDiv, baseName + '-rotated.pdf', {
      'Rotation': rotDeg + '°',
      'Pages': pages.length,
      'Output Size': formatFileSize(processedBlob.size)
    });

  } catch (error) {
    console.error('Rotate PDF error:', error);
    resultDiv.innerHTML = '';
    showError(resultDiv, error.message || 'Something went wrong. Please try again.');
    document.getElementById('rotateBtn').disabled = false;
  }
}

/* ============================================================
   TOOL: COMPRESS PDF
   Target reduction slider (0% → 80%).
   The slider is the user's GOAL — not a guarantee.
   Two real compression methods are used depending on target:
     • 0-25%  → structural repack via pdf-lib (lossless, fast)
     • 25-80% → rasterize pages to JPEG via pdf.js and rebuild
                (lossy, actually achieves significant reduction)
   The displayed size is ALWAYS the real Blob.size — never faked.
   Download uses the EXACT same blob shown in the stats.
   ============================================================ */

function renderCompressPdf(container) {
  const accent = toolState.config.accent;
  container.innerHTML = `
    <div class="info-box">Set your target reduction. We'll compress as close to that goal as practical. The displayed size is always the real output — never estimated.</div>
    <div class="tool-upload" id="compressPdfDrop" tabindex="0" role="button" aria-label="Upload PDF file">
      <span class="upload-label">📄 Select PDF File</span>
      <p>Drag &amp; drop your PDF here, or click to browse</p>
      <input type="file" id="compressPdfInput" accept=".pdf" />
    </div>
    <div id="compressPdfFileInfo" style="margin-bottom:16px;"></div>

    <div class="tool-options" id="compressPdfOptions" style="display:none;">
      <div class="option-group">
        <div class="compress-slider-header">
          <label class="option-label" for="compressSlider">Target Reduction</label>
          <span class="compress-target-badge" id="compressTargetBadge" style="background:${accent};">40% smaller</span>
        </div>
        <div class="compress-slider-track">
          <span class="compress-slider-label">0%</span>
          <input
            type="range"
            id="compressSlider"
            class="compress-slider"
            min="0" max="80" step="5" value="40"
            oninput="onCompressSliderInput(this.value)"
            style="--compress-accent:${accent};"
          />
          <span class="compress-slider-label">80%</span>
        </div>
        <p class="compress-method-hint" id="compressMethodHint">
          Structural repack + image optimisation
        </p>
      </div>

      <div class="compress-live-stats" id="compressPdfLiveStats">
        <div class="compress-stats-row" id="compressPdfStatsInner">
          <div class="compress-stat-block">
            <div class="compress-stat-label">Original</div>
            <div class="compress-stat-value" id="compressOrigSize">—</div>
          </div>
          <div class="compress-stat-block">
            <div class="compress-stat-label">Target</div>
            <div class="compress-stat-value" id="compressTargetSize" style="color:var(--text-secondary);">—</div>
          </div>
          <div class="compress-stat-block">
            <div class="compress-stat-label">Actual Output</div>
            <div class="compress-stat-value" id="compressOutSize">—</div>
          </div>
          <div class="compress-stat-block">
            <div class="compress-stat-label">Actual Reduction</div>
            <div class="compress-stat-value" id="compressReduction" style="color:#2E7D32;">—</div>
          </div>
        </div>
        <div class="compress-processing" id="compressPdfProcessing" style="display:none;">
          <div class="spinner" style="width:18px;height:18px;margin:0 auto 6px;"></div>
          <span id="compressPdfProcessingText">Processing…</span>
        </div>
      </div>
    </div>

    <button class="btn-process" id="compressPdfBtn" disabled onclick="downloadCompressedPdf()" style="background:${accent};">
      Download Compressed PDF
    </button>
    <div id="compressPdfResult"></div>`;

  // State: target percentage (0-80) and the last generated blob
  toolState.compressPdfTarget = 40;          // slider value (%)
  toolState.compressedPdfBlob = null;        // exact blob to download
  toolState.compressPdfDebounce = null;      // debounce timer ID
  toolState.compressPdfFile = null;

  setupToolDropzone('compressPdfDrop', 'compressPdfInput', 'pdf', false, async function (files) {
    toolState.compressPdfFile = files[0];
    document.getElementById('compressPdfOptions').style.display = 'block';
    document.getElementById('compressPdfFileInfo').innerHTML =
      `<div class="file-item"><span class="file-item-icon">📄</span>
       <span class="file-item-name">${files[0].name}</span>
       <span class="file-item-size">${formatFileSize(files[0].size)}</span></div>`;

    // Show original size and compute target size estimate for display
    document.getElementById('compressOrigSize').textContent = formatFileSize(files[0].size);
    updateCompressTargetDisplay(toolState.compressPdfTarget);

    // Run initial compression immediately
    await runCompressPdfPreview();
  });
}

// Called on every slider move — updates the label and debounces the heavy processing
function onCompressSliderInput(value) {
  const target = parseInt(value);
  toolState.compressPdfTarget = target;
  updateCompressTargetDisplay(target);

  // Debounce: wait 600ms after user stops dragging before processing
  clearTimeout(toolState.compressPdfDebounce);
  toolState.compressPdfDebounce = setTimeout(function () {
    runCompressPdfPreview();
  }, 600);
}

// Update the badge label and "target size" stat — these update instantly on drag (no processing)
function updateCompressTargetDisplay(target) {
  const badge = document.getElementById('compressTargetBadge');
  if (badge) badge.textContent = target + '% smaller';

  // Show what the file WOULD be at the target — clearly labelled as a goal, not a result
  const file = toolState.compressPdfFile;
  if (file) {
    const targetBytes = file.size * (1 - target / 100);
    const targetEl = document.getElementById('compressTargetSize');
    if (targetEl) targetEl.textContent = '≈ ' + formatFileSize(targetBytes) + ' (goal)';
  }

  // Update the method hint based on target
  const hintEl = document.getElementById('compressMethodHint');
  if (hintEl) {
    if (target <= 10) {
      hintEl.textContent = 'Structural repack only — minimal visual change';
    } else if (target <= 25) {
      hintEl.textContent = 'Structural repack — lossless, fast';
    } else if (target <= 50) {
      hintEl.textContent = 'Image optimisation — slight quality reduction';
    } else {
      hintEl.textContent = 'Aggressive image optimisation — noticeable quality reduction';
    }
  }
}

// Map target percentage (0-80) to JPEG quality (0.0-1.0) for rasterization mode.
// Lower target → higher quality JPEG. Higher target → more compression.
function targetToJpegQuality(target) {
  // target 25 → quality 0.92 (near-lossless)
  // target 40 → quality 0.75
  // target 60 → quality 0.55
  // target 80 → quality 0.30
  const quality = 1.0 - (target - 25) / 55 * 0.70;
  return Math.max(0.20, Math.min(0.95, quality));
}

// THE ONLY PLACE that generates the output blob.
// Uses two strategies:
//   target 0-25%  → structural repack with pdf-lib (lossless)
//   target 25-80% → rasterize each page to JPEG, rebuild with pdf-lib
async function runCompressPdfPreview() {
  const file = toolState.compressPdfFile;
  if (!file) return;

  const target = toolState.compressPdfTarget;

  const processingEl = document.getElementById('compressPdfProcessing');
  const processingText = document.getElementById('compressPdfProcessingText');
  const statsInner = document.getElementById('compressPdfStatsInner');
  const btn = document.getElementById('compressPdfBtn');

  // Show processing state
  if (processingEl) processingEl.style.display = 'block';
  if (statsInner) statsInner.style.opacity = '0.35';
  if (btn) btn.disabled = true;
  toolState.compressedPdfBlob = null;

  try {
    let blob;

    if (target <= 25) {
      // ── STRATEGY A: Structural repack (lossless) ──────────────────
      // pdf-lib re-serialises the PDF with object streams enabled.
      // This removes redundant objects, compresses cross-reference tables,
      // and can reduce file size noticeably for text-heavy PDFs.
      if (processingText) processingText.textContent = 'Repacking PDF structure…';

      const PDFLib = await loadPdfLib();
      const { PDFDocument } = PDFLib;

      const arrayBuffer = await readFileAsArrayBuffer(file);
      let pdfDoc;
      try {
        pdfDoc = await PDFDocument.load(arrayBuffer, { ignoreEncryption: true, updateMetadata: false });
      } catch (e) {
        throw new Error('Unable to open this PDF. It may be password-protected or corrupted.');
      }

      const useStreams = target > 10; // 0-10%: minimal; 10-25%: use streams
      const pdfBytes = await pdfDoc.save({ useObjectStreams: useStreams, addDefaultPage: false });
      blob = new Blob([pdfBytes], { type: 'application/pdf' });

    } else {
      // ── STRATEGY B: Rasterize pages to JPEG, rebuild PDF ──────────
      // Each page is rendered to a canvas via pdf.js then encoded as JPEG.
      // The JPEG quality is derived from the target percentage.
      // This is the only way to achieve large reductions client-side.
      // Trade-off: text may appear slightly softer at very low JPEG quality.
      const jpegQuality = targetToJpegQuality(target);
      if (processingText) processingText.textContent = 'Optimising images (quality ' + Math.round(jpegQuality * 100) + '%)…';

      const [pdfjsLib, PDFLib] = await Promise.all([loadPdfJs(), loadPdfLib()]);
      const { PDFDocument } = PDFLib;

      // Load with pdf.js for rendering
      const arrayBuffer = await readFileAsArrayBuffer(file);
      const pdfJsDoc = await pdfjsLib.getDocument({ data: arrayBuffer.slice(0) }).promise;
      const pageCount = pdfJsDoc.numPages;

      // Create a new blank PDF document to write into
      const newPdf = await PDFDocument.create();

      // Render each page as JPEG and embed it
      for (let i = 0; i < pageCount; i++) {
        if (processingText) {
          processingText.textContent = 'Optimising page ' + (i + 1) + ' of ' + pageCount + '…';
        }

        const page = await pdfJsDoc.getPage(i + 1);
        // Use scale 1.5 — good balance of quality and file size
        const viewport = page.getViewport({ scale: 1.5 });
        const canvas = document.createElement('canvas');
        canvas.width = viewport.width;
        canvas.height = viewport.height;
        await page.render({ canvasContext: canvas.getContext('2d'), viewport: viewport }).promise;

        // Encode the canvas as JPEG at the computed quality
        const jpegDataUrl = canvas.toDataURL('image/jpeg', jpegQuality);
        // Strip the data URL header to get raw base64
        const base64 = jpegDataUrl.split(',')[1];
        const binaryStr = atob(base64);
        const bytes = new Uint8Array(binaryStr.length);
        for (let b = 0; b < binaryStr.length; b++) {
          bytes[b] = binaryStr.charCodeAt(b);
        }

        // Embed the JPEG image into the new PDF
        const jpegImage = await newPdf.embedJpg(bytes);
        const pdfPage = newPdf.addPage([viewport.width, viewport.height]);
        pdfPage.drawImage(jpegImage, {
          x: 0, y: 0,
          width: viewport.width,
          height: viewport.height
        });
      }

      const pdfBytes = await newPdf.save({ useObjectStreams: true });
      blob = new Blob([pdfBytes], { type: 'application/pdf' });
    }

    // Store for download — THIS IS THE EXACT BLOB the Download button will use
    toolState.compressedPdfBlob = blob;

    // Update stats with REAL numbers from the actual blob
    const originalSize = file.size;
    const outputSize = blob.size;
    const savedBytes = originalSize - outputSize;
    const actualReduction = ((savedBytes / originalSize) * 100).toFixed(1);

    document.getElementById('compressOutSize').textContent = formatFileSize(outputSize);
    const reductionEl = document.getElementById('compressReduction');
    if (savedBytes > 0) {
      reductionEl.textContent = '−' + actualReduction + '%';
      reductionEl.style.color = '#2E7D32';
    } else {
      reductionEl.textContent = 'No reduction';
      reductionEl.style.color = 'var(--text-secondary)';
    }

    if (btn) btn.disabled = false;

  } catch (error) {
    console.error('Compress PDF preview error:', error);
    const resultDiv = document.getElementById('compressPdfResult');
    if (resultDiv) showError(resultDiv, error.message || 'Something went wrong. Please try again.');
    if (btn) btn.disabled = false;
  } finally {
    if (processingEl) processingEl.style.display = 'none';
    if (statsInner) statsInner.style.opacity = '1';
  }
}

// Download the EXACT blob generated in runCompressPdfPreview — no re-processing
function downloadCompressedPdf() {
  const blob = toolState.compressedPdfBlob;
  if (!blob) {
    alert('Please wait for processing to finish before downloading.');
    return;
  }

  const file = toolState.compressPdfFile;
  const baseName = getBaseName(file.name);
  processedBlob = blob;
  downloadBlob(blob, baseName + '-compressed.pdf');

  // Confirm the download with a result panel showing target vs actual
  const resultDiv = document.getElementById('compressPdfResult');
  if (!resultDiv) return;

  const originalSize = file.size;
  const outputSize = blob.size;
  const savedBytes = originalSize - outputSize;
  const actualReduction = ((savedBytes / originalSize) * 100).toFixed(1);
  const target = toolState.compressPdfTarget;
  const accent = toolState.config.accent;

  let reductionNote = '';
  if (savedBytes <= 0) {
    reductionNote = '<p style="font-size:13px;color:var(--text-secondary);margin-bottom:16px;">This file could not be reduced further. The output is the same size as the original.</p>';
  }

  resultDiv.innerHTML = `
    <div class="result-area">
      <div class="result-success-icon">✅</div>
      <h2 class="result-title">Downloaded!</h2>
      ${reductionNote}
      <div class="result-stats">
        <div class="result-stat">
          <div class="result-stat-label">Target</div>
          <div class="result-stat-value">${target}%</div>
        </div>
        <div class="result-stat">
          <div class="result-stat-label">Actual Reduction</div>
          <div class="result-stat-value ${savedBytes > 0 ? 'saved' : ''}">${savedBytes > 0 ? '−' + actualReduction + '%' : 'None'}</div>
        </div>
        <div class="result-stat">
          <div class="result-stat-label">Original</div>
          <div class="result-stat-value">${formatFileSize(originalSize)}</div>
        </div>
        <div class="result-stat">
          <div class="result-stat-label">Compressed</div>
          <div class="result-stat-value">${formatFileSize(outputSize)}</div>
        </div>
        ${savedBytes > 0 ? `<div class="result-stat">
          <div class="result-stat-label">Saved</div>
          <div class="result-stat-value saved">${formatFileSize(savedBytes)}</div>
        </div>` : ''}
      </div>
      <button class="btn-download" onclick="downloadCompressedPdf()" style="background:${accent};">
        <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5"
          stroke-linecap="round" stroke-linejoin="round"><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/>
          <polyline points="7 10 12 15 17 10"/><line x1="12" y1="15" x2="12" y2="3"/></svg>
        Download Again
      </button>
      <button class="btn-start-again" onclick="openTool('compress-pdf')">↺ Start Again</button>
    </div>`;
}


/* ============================================================
   TOOL: PDF → IMAGE

   Converts each PDF page to a JPG or PNG image
   ============================================================ */

function renderPdfToImage(container) {
  const accent = toolState.config.accent;
  container.innerHTML = `
    <div class="tool-upload" id="pdfImgDrop" tabindex="0" role="button" aria-label="Upload PDF file">
      <span class="upload-label">📄 Select PDF File</span>
      <p>Drag &amp; drop your PDF here, or click to browse</p>
      <input type="file" id="pdfImgInput" accept=".pdf" />
    </div>
    <div id="pdfImgInfo" style="margin-bottom:16px;"></div>
    <div class="tool-options" id="pdfImgOptions" style="display:none;">
      <div class="option-group">
        <label class="option-label">Output Format</label>
        <div class="btn-group">
          <button class="btn-choice active" onclick="setPdfImgFormat(this,'jpeg')">JPG</button>
          <button class="btn-choice" onclick="setPdfImgFormat(this,'png')">PNG</button>
        </div>
      </div>
      <div class="option-group">
        <label class="option-label">Resolution</label>
        <div class="btn-group">
          <button class="btn-choice" onclick="setPdfImgScale(this,1.0)">Standard</button>
          <button class="btn-choice active" onclick="setPdfImgScale(this,1.5)">Good</button>
          <button class="btn-choice" onclick="setPdfImgScale(this,2.0)">High</button>
        </div>
      </div>
    </div>
    <button class="btn-process" id="pdfImgBtn" disabled onclick="processPdfToImage()" style="background:${accent};">
      Convert to Images
    </button>
    <div id="pdfImgResult"></div>`;

  toolState.pdfImgFormat = 'jpeg';
  toolState.pdfImgScale = 1.5;

  setupToolDropzone('pdfImgDrop', 'pdfImgInput', 'pdf', false, async function (files) {
    toolState.pdfImgFile = files[0];
    document.getElementById('pdfImgOptions').style.display = 'block';
    document.getElementById('pdfImgBtn').disabled = false;

    try {
      const pdfjsLib = await loadPdfJs();
      const buf = await readFileAsArrayBuffer(files[0]);
      const doc = await pdfjsLib.getDocument({ data: buf }).promise;
      document.getElementById('pdfImgInfo').innerHTML =
        `<div class="file-item"><span class="file-item-icon">📄</span>
         <span class="file-item-name">${files[0].name}</span>
         <span class="file-item-size">${doc.numPages} pages &middot; ${formatFileSize(files[0].size)}</span></div>`;
    } catch (e) {
      document.getElementById('pdfImgInfo').innerHTML =
        `<div class="file-item"><span class="file-item-icon">📄</span>
         <span class="file-item-name">${files[0].name}</span>
         <span class="file-item-size">${formatFileSize(files[0].size)}</span></div>`;
    }
  });
}

function setPdfImgFormat(button, format) {
  document.querySelectorAll('#pdfImgOptions .btn-group:first-of-type .btn-choice').forEach(function (b) { b.classList.remove('active'); });
  button.classList.add('active');
  toolState.pdfImgFormat = format;
}

function setPdfImgScale(button, scale) {
  document.querySelectorAll('#pdfImgOptions .btn-group:last-of-type .btn-choice').forEach(function (b) { b.classList.remove('active'); });
  button.classList.add('active');
  toolState.pdfImgScale = scale;
}

async function processPdfToImage() {
  const file = toolState.pdfImgFile;
  if (!file) return;

  const resultDiv = document.getElementById('pdfImgResult');
  resultDiv.innerHTML = createLoadingHTML();
  document.getElementById('pdfImgBtn').disabled = true;

  try {
    const pdfjsLib = await loadPdfJs();
    const arrayBuffer = await readFileAsArrayBuffer(file);
    const pdfDoc = await pdfjsLib.getDocument({ data: arrayBuffer }).promise;
    const pageCount = pdfDoc.numPages;
    const scale = toolState.pdfImgScale;
    const format = toolState.pdfImgFormat;
    const ext = format === 'jpeg' ? 'jpg' : 'png';
    const baseName = getBaseName(file.name);
    const outputImages = [];

    for (let i = 0; i < pageCount; i++) {
      const canvas = await renderPdfPageToCanvas(pdfDoc, i, scale);
      const blob = await new Promise(function (resolve) {
        canvas.toBlob(function (b) { resolve(b); }, 'image/' + format, 0.92);
      });
      outputImages.push({ blob: blob, name: baseName + '-page-' + (i + 1) + '.' + ext, size: blob.size });
    }

    if (outputImages.length === 1) {
      // Single page: download directly, no ZIP needed
      processedBlob = outputImages[0].blob;
      showResultWithDownload(resultDiv, outputImages[0].name, {
        'Format': ext.toUpperCase(),
        'Size': formatFileSize(outputImages[0].blob.size)
      });
    } else {
      // Multiple pages: pack into one ZIP file so the user downloads once
      resultDiv.innerHTML = createLoadingHTML('Creating ZIP file…');

      const JSZip = await loadJsZip();
      const zip = new JSZip();

      // Add every image to the ZIP in page order
      for (let j = 0; j < outputImages.length; j++) {
        const img = outputImages[j];
        // Convert blob to ArrayBuffer for JSZip
        const arrayBuffer = await img.blob.arrayBuffer();
        zip.file('page-' + (j + 1) + '.' + ext, arrayBuffer);
      }

      // Generate the ZIP blob
      const zipBlob = await zip.generateAsync({ type: 'blob', compression: 'DEFLATE' });
      processedBlob = zipBlob;

      const zipName = getBaseName(file.name) + '-images.zip';
      const accent = toolState.config.accent;
      const totalSize = outputImages.reduce(function (sum, img) { return sum + img.size; }, 0);

      resultDiv.innerHTML = `
        <div class="result-area">
          <div class="result-success-icon">✅</div>
          <h2 class="result-title">Conversion Complete</h2>
          <div class="result-stats">
            <div class="result-stat">
              <div class="result-stat-label">Pages</div>
              <div class="result-stat-value">${outputImages.length}</div>
            </div>
            <div class="result-stat">
              <div class="result-stat-label">Format</div>
              <div class="result-stat-value">${ext.toUpperCase()}</div>
            </div>
            <div class="result-stat">
              <div class="result-stat-label">ZIP Size</div>
              <div class="result-stat-value">${formatFileSize(zipBlob.size)}</div>
            </div>
          </div>
          <p style="font-size:13px;color:var(--text-secondary);margin-bottom:20px;">
            All ${outputImages.length} images are packed in one ZIP file.
          </p>
          <button class="btn-download" onclick="handleDownload('${zipName}')" style="background:${accent};">
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5"
              stroke-linecap="round" stroke-linejoin="round"><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/>
              <polyline points="7 10 12 15 17 10"/><line x1="12" y1="15" x2="12" y2="3"/></svg>
            Download ZIP (${outputImages.length} images)
          </button>
          <button class="btn-start-again" onclick="openTool('pdf-to-image')">↺ Start Again</button>
        </div>`;
    }

  } catch (error) {
    console.error('PDF to Image error:', error);
    resultDiv.innerHTML = '';
    showError(resultDiv, error.message || 'Something went wrong. Please try another file.');
    document.getElementById('pdfImgBtn').disabled = false;
  }
}

function downloadPdfImage(index) {
  const imgs = toolState.pdfImgOutputs;
  if (imgs && imgs[index]) {
    downloadBlob(imgs[index].blob, imgs[index].name);
  }
}

/* ============================================================
   TOOL: IMAGE → PDF
   Converts one or more images into a single PDF file
   ============================================================ */

function renderImageToPdf(container) {
  const accent = toolState.config.accent;
  toolState.imgPdfFiles = [];

  container.innerHTML = `
    <div class="info-box">Add one or more images. They will be combined into a single PDF in the order shown.</div>

    <div class="tool-upload" id="imgPdfDrop" tabindex="0" role="button" aria-label="Upload images">
      <span class="upload-label">🖼️ Add Images</span>
      <p>Drag &amp; drop images here, or click to browse</p>
      <input type="file" id="imgPdfInput" multiple accept=".jpg,.jpeg,.png,.webp" />
    </div>

    <div id="imgPdfFileListWrap" style="display:none; margin-bottom:12px;">
      <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:8px;">
        <span id="imgPdfFileCount" style="font-size:13px;font-weight:600;color:var(--text-secondary);"></span>
        <div style="display:flex;gap:8px;">
          <button class="btn-add-more" id="imgPdfAddMoreBtn" onclick="imgPdfPickMore()" style="color:${accent};">
            + Add More Files
          </button>
          <button class="btn-clear-all-files" onclick="imgPdfClearAll()" style="color:var(--text-secondary);">
            Clear All
          </button>
        </div>
      </div>
      <ul id="imgPdfOrderedList" class="merge-file-list"></ul>
    </div>

    <button class="btn-process" id="imgPdfBtn" disabled onclick="processImageToPdf()" style="background:${accent};">
      Convert to PDF
    </button>
    <div id="imgPdfResult"></div>`;

  // Hidden secondary input for "Add More Files"
  const moreInput = document.createElement('input');
  moreInput.type = 'file';
  moreInput.id = 'imgPdfMoreInput';
  moreInput.multiple = true;
  moreInput.accept = '.jpg,.jpeg,.png,.webp';
  moreInput.style.display = 'none';
  moreInput.addEventListener('change', function () {
    const newFiles = validateToolFiles(Array.from(this.files), 'image', true);
    if (newFiles.length > 0) imgPdfAddFiles(newFiles);
    this.value = '';
  });
  container.appendChild(moreInput);

  setupToolDropzone('imgPdfDrop', 'imgPdfInput', 'image', true, function (files) {
    imgPdfAddFiles(files);
  });
}

function imgPdfPickMore() {
  const input = document.getElementById('imgPdfMoreInput');
  if (input) input.click();
}

function imgPdfAddFiles(newFiles) {
  newFiles.forEach(function (file) {
    toolState.imgPdfFiles.push(file);
  });
  renderImgPdfFileList();
}

function imgPdfRemoveFile(index) {
  toolState.imgPdfFiles.splice(index, 1);
  renderImgPdfFileList();
}

function imgPdfMoveUp(index) {
  if (index === 0) return;
  const tmp = toolState.imgPdfFiles[index - 1];
  toolState.imgPdfFiles[index - 1] = toolState.imgPdfFiles[index];
  toolState.imgPdfFiles[index] = tmp;
  renderImgPdfFileList();
}

function imgPdfMoveDown(index) {
  const files = toolState.imgPdfFiles;
  if (index === files.length - 1) return;
  const tmp = files[index + 1];
  files[index + 1] = files[index];
  files[index] = tmp;
  renderImgPdfFileList();
}

function imgPdfClearAll() {
  toolState.imgPdfFiles = [];
  renderImgPdfFileList();
}

function renderImgPdfFileList() {
  const files = toolState.imgPdfFiles;
  const wrap = document.getElementById('imgPdfFileListWrap');
  const list = document.getElementById('imgPdfOrderedList');
  const countEl = document.getElementById('imgPdfFileCount');
  const btn = document.getElementById('imgPdfBtn');

  if (!wrap || !list) return;

  if (files.length === 0) {
    wrap.style.display = 'none';
    if (btn) btn.disabled = true;
    return;
  }

  wrap.style.display = 'block';
  countEl.textContent = files.length + ' image' + (files.length !== 1 ? 's' : '') + ' selected';
  btn.disabled = false;

  list.innerHTML = '';
  files.forEach(function (file, index) {
    const li = document.createElement('li');
    li.className = 'merge-file-item';
    li.innerHTML = `
      <span class="merge-file-order">${index + 1}</span>
      <span class="file-item-icon">🖼️</span>
      <span class="file-item-name" title="${file.name}">${file.name}</span>
      <span class="file-item-size">${formatFileSize(file.size)}</span>
      <div class="merge-file-actions">
        <button class="merge-btn-order" onclick="imgPdfMoveUp(${index})"
          ${index === 0 ? 'disabled' : ''} title="Move up" aria-label="Move up">↑</button>
        <button class="merge-btn-order" onclick="imgPdfMoveDown(${index})"
          ${index === files.length - 1 ? 'disabled' : ''} title="Move down" aria-label="Move down">↓</button>
        <button class="merge-btn-remove" onclick="imgPdfRemoveFile(${index})"
          title="Remove" aria-label="Remove file">×</button>
      </div>`;
    list.appendChild(li);
  });
}

async function processImageToPdf() {
  const files = toolState.imgPdfFiles;
  if (!files || files.length === 0) return;

  const resultDiv = document.getElementById('imgPdfResult');
  resultDiv.innerHTML = createLoadingHTML();
  document.getElementById('imgPdfBtn').disabled = true;

  try {
    const PDFLib = await loadPdfLib();
    const { PDFDocument } = PDFLib;
    const pdfDoc = await PDFDocument.create();

    for (const file of files) {
      const arrayBuffer = await readFileAsArrayBuffer(file);
      const ext = getExtension(file.name);
      let pdfImage;

      if (ext === 'jpg' || ext === 'jpeg') {
        pdfImage = await pdfDoc.embedJpg(arrayBuffer);
      } else if (ext === 'png') {
        pdfImage = await pdfDoc.embedPng(arrayBuffer);
      } else {
        // WebP and others: convert to PNG via canvas first
        const dataUrl = await readFileAsDataURL(file);
        const pngBlob = await convertImageToBlob(dataUrl, 'image/png', 1.0);
        const pngBuffer = await pngBlob.arrayBuffer();
        pdfImage = await pdfDoc.embedPng(pngBuffer);
      }

      const { width, height } = pdfImage;
      const page = pdfDoc.addPage([width, height]);
      page.drawImage(pdfImage, { x: 0, y: 0, width: width, height: height });
    }

    const pdfBytes = await pdfDoc.save();
    processedBlob = new Blob([pdfBytes], { type: 'application/pdf' });

    showResultWithDownload(resultDiv, 'images.pdf', {
      'Pages': files.length,
      'Output Size': formatFileSize(processedBlob.size)
    });

  } catch (error) {
    console.error('Image to PDF error:', error);
    resultDiv.innerHTML = '';
    showError(resultDiv, error.message || 'Something went wrong. Please try again.');
    document.getElementById('imgPdfBtn').disabled = false;
  }
}

/* ============================================================
   TOOL: COMPRESS IMAGE
   Reduces image file size using the canvas API.
   The ACTUAL blob.size is shown – never a fake estimate.
   ============================================================ */

function renderCompressImage(container) {
  const accent = toolState.config.accent;
  container.innerHTML = `
    <div class="tool-upload" id="compImgDrop" tabindex="0" role="button" aria-label="Upload image">
      <span class="upload-label">🖼️ Select Image</span>
      <p>Drag &amp; drop an image here, or click to browse</p>
      <input type="file" id="compImgInput" accept=".jpg,.jpeg,.png,.webp" />
    </div>
    <div id="compImgPreview" style="margin-bottom:16px;"></div>
    <div class="tool-options" id="compImgOptions" style="display:none;">
      <div class="option-group">
        <label class="option-label">Quality</label>
        <div class="range-group">
          <input type="range" id="compImgQuality" min="10" max="95" value="75"
            oninput="updateCompressPreview()" aria-label="Quality" style="accent-color:${accent};" />
          <span class="range-value" id="compImgQualityVal">75%</span>
        </div>
      </div>
      <div class="option-group">
        <label class="option-label">Output Format</label>
        <div class="btn-group">
          <button class="btn-choice active" onclick="setCompImgFormat(this,'jpeg')">JPG</button>
          <button class="btn-choice" onclick="setCompImgFormat(this,'png')">PNG</button>
          <button class="btn-choice" onclick="setCompImgFormat(this,'webp')">WebP</button>
        </div>
      </div>
      <div id="compImgLiveStats" style="margin-top:12px;"></div>
    </div>
    <button class="btn-process" id="compImgBtn" disabled onclick="processCompressImage()" style="background:${accent};">
      Compress Image
    </button>
    <div id="compImgResult"></div>`;

  toolState.compImgFormat = 'jpeg';

  setupToolDropzone('compImgDrop', 'compImgInput', 'image', false, async function (files) {
    toolState.compImgFile = files[0];
    document.getElementById('compImgOptions').style.display = 'block';
    document.getElementById('compImgBtn').disabled = false;
    await loadCompressImagePreview(files[0]);
    await updateCompressPreview();
  });
}

async function loadCompressImagePreview(file) {
  const previewDiv = document.getElementById('compImgPreview');
  previewDiv.innerHTML = '';

  const dataUrl = await readFileAsDataURL(file);
  const img = new Image();
  await new Promise(function (resolve, reject) {
    img.onload = resolve;
    img.onerror = function () { reject(new Error('Could not load the image.')); };
    img.src = dataUrl;
  });

  // Store the full-resolution canvas for processing
  const canvas = document.createElement('canvas');
  canvas.width = img.naturalWidth;
  canvas.height = img.naturalHeight;
  canvas.getContext('2d').drawImage(img, 0, 0);
  toolState.compImgCanvas = canvas;

  // Show a small preview
  const previewImg = document.createElement('img');
  previewImg.src = dataUrl;
  previewImg.style.cssText = 'max-width:100%;max-height:200px;object-fit:contain;border-radius:8px;border:1px solid var(--border-color);display:block;margin:0 auto;';
  previewImg.alt = 'Image preview';
  previewDiv.appendChild(previewImg);
}

function setCompImgFormat(button, format) {
  document.querySelectorAll('#compImgOptions .btn-group .btn-choice').forEach(function (b) { b.classList.remove('active'); });
  button.classList.add('active');
  toolState.compImgFormat = format;
  updateCompressPreview();
}

async function updateCompressPreview() {
  if (!toolState.compImgCanvas) return;

  const qualityEl = document.getElementById('compImgQuality');
  const quality = parseInt(qualityEl.value) / 100;
  document.getElementById('compImgQualityVal').textContent = qualityEl.value + '%';

  const format = toolState.compImgFormat;
  const mimeType = 'image/' + format;

  // Generate the ACTUAL blob to get the real compressed size
  const blob = await new Promise(function (resolve) {
    toolState.compImgCanvas.toBlob(function (b) { resolve(b); }, mimeType, quality);
  });

  const originalSize = toolState.compImgFile.size;
  const compressedSize = blob.size;
  const saved = originalSize - compressedSize;
  const reduction = ((saved / originalSize) * 100).toFixed(1);

  const statsEl = document.getElementById('compImgLiveStats');
  if (statsEl) {
    statsEl.innerHTML = `
      <div style="display:flex;gap:16px;flex-wrap:wrap;font-size:13px;color:var(--text-secondary);">
        <span>Original: <strong style="color:var(--text-primary);">${formatFileSize(originalSize)}</strong></span>
        <span>Estimated output: <strong style="color:var(--text-primary);">${formatFileSize(compressedSize)}</strong></span>
        ${saved > 0 ? `<span style="color:#2E7D32;">Saves ~${reduction}%</span>` : ''}
      </div>`;
  }
}

async function processCompressImage() {
  if (!toolState.compImgCanvas) return;

  const qualityEl = document.getElementById('compImgQuality');
  const quality = parseInt(qualityEl.value) / 100;
  const format = toolState.compImgFormat;
  const mimeType = 'image/' + format;
  const ext = format === 'jpeg' ? 'jpg' : format;

  const resultDiv = document.getElementById('compImgResult');
  resultDiv.innerHTML = createLoadingHTML();
  document.getElementById('compImgBtn').disabled = true;

  // Generate the final blob — this is what the user downloads
  const blob = await new Promise(function (resolve) {
    toolState.compImgCanvas.toBlob(function (b) { resolve(b); }, mimeType, quality);
  });

  processedBlob = blob; // Store it for download

  const originalSize = toolState.compImgFile.size;
  const compressedSize = blob.size;
  const saved = originalSize - compressedSize;
  const reduction = ((saved / originalSize) * 100).toFixed(1);
  const baseName = getBaseName(toolState.compImgFile.name);

  let stats;
  if (saved > 0) {
    stats = {
      'Original': formatFileSize(originalSize),
      'Compressed': formatFileSize(compressedSize),
      'Saved': formatFileSize(saved),
      'Reduction': reduction + '%'
    };
  } else {
    stats = {
      'Original': formatFileSize(originalSize),
      'Output': formatFileSize(compressedSize),
      'Note': 'Try a lower quality setting'
    };
  }

  showResultWithDownload(resultDiv, baseName + '-compressed.' + ext, stats);
}

/* ============================================================
   TOOL: RESIZE IMAGE
   ============================================================ */

function renderResizeImage(container) {
  const accent = toolState.config.accent;
  container.innerHTML = `
    <div class="tool-upload" id="resizeDrop" tabindex="0" role="button" aria-label="Upload image">
      <span class="upload-label">🖼️ Select Image</span>
      <p>Drag &amp; drop an image here, or click to browse</p>
      <input type="file" id="resizeInput" accept=".jpg,.jpeg,.png,.webp" />
    </div>
    <div id="resizeFileInfo" style="margin-bottom:16px;"></div>
    <div class="tool-options" id="resizeOptions" style="display:none;">
      <div class="option-group">
        <label class="option-label">Presets</label>
        <div class="btn-group">
          <button class="btn-choice" onclick="applyResizePreset(1920,1080)">1920×1080</button>
          <button class="btn-choice" onclick="applyResizePreset(1280,720)">1280×720</button>
          <button class="btn-choice" onclick="applyResizePreset(1080,1080)">1080×1080</button>
          <button class="btn-choice" onclick="applyResizePreset(800,600)">800×600</button>
        </div>
      </div>
      <div class="option-group">
        <label class="option-label">Width &amp; Height (px)</label>
        <div class="option-input-row">
          <input type="number" class="option-input" id="resizeWidth" placeholder="Width" min="1" oninput="onResizeWidthChange()" />
          <span style="font-size:16px;color:var(--text-secondary);">×</span>
          <input type="number" class="option-input" id="resizeHeight" placeholder="Height" min="1" oninput="onResizeHeightChange()" />
        </div>
      </div>
      <div class="option-group">
        <label class="checkbox-row">
          <input type="checkbox" id="resizeLock" checked />
          <span>Maintain aspect ratio</span>
        </label>
      </div>
      <div class="option-group">
        <label class="option-label">Output Format</label>
        <div class="btn-group">
          <button class="btn-choice active" onclick="setResizeFormat(this,'jpeg')">JPG</button>
          <button class="btn-choice" onclick="setResizeFormat(this,'png')">PNG</button>
          <button class="btn-choice" onclick="setResizeFormat(this,'webp')">WebP</button>
        </div>
      </div>
    </div>
    <button class="btn-process" id="resizeBtn" disabled onclick="processResizeImage()" style="background:${accent};">
      Resize Image
    </button>
    <div id="resizeResult"></div>`;

  toolState.resizeFormat = 'jpeg';

  setupToolDropzone('resizeDrop', 'resizeInput', 'image', false, async function (files) {
    toolState.resizeFile = files[0];
    document.getElementById('resizeOptions').style.display = 'block';
    document.getElementById('resizeBtn').disabled = false;

    const dataUrl = await readFileAsDataURL(files[0]);
    const img = new Image();
    await new Promise(function (resolve) { img.onload = resolve; img.src = dataUrl; });
    toolState.resizeOrigW = img.naturalWidth;
    toolState.resizeOrigH = img.naturalHeight;
    toolState.resizeAspect = img.naturalWidth / img.naturalHeight;

    document.getElementById('resizeWidth').value = img.naturalWidth;
    document.getElementById('resizeHeight').value = img.naturalHeight;
    document.getElementById('resizeFileInfo').innerHTML =
      `<div class="file-item"><span class="file-item-icon">🖼️</span>
       <span class="file-item-name">${files[0].name}</span>
       <span class="file-item-size">${img.naturalWidth}×${img.naturalHeight} &middot; ${formatFileSize(files[0].size)}</span></div>`;
  });
}

function applyResizePreset(w, h) {
  document.getElementById('resizeWidth').value = w;
  document.getElementById('resizeHeight').value = h;
  document.getElementById('resizeLock').checked = false;
}

function onResizeWidthChange() {
  if (document.getElementById('resizeLock').checked && toolState.resizeAspect) {
    const w = parseInt(document.getElementById('resizeWidth').value);
    if (!isNaN(w) && w > 0) {
      document.getElementById('resizeHeight').value = Math.round(w / toolState.resizeAspect);
    }
  }
}

function onResizeHeightChange() {
  if (document.getElementById('resizeLock').checked && toolState.resizeAspect) {
    const h = parseInt(document.getElementById('resizeHeight').value);
    if (!isNaN(h) && h > 0) {
      document.getElementById('resizeWidth').value = Math.round(h * toolState.resizeAspect);
    }
  }
}

function setResizeFormat(button, format) {
  document.querySelectorAll('#resizeOptions .btn-group:last-of-type .btn-choice').forEach(function (b) { b.classList.remove('active'); });
  button.classList.add('active');
  toolState.resizeFormat = format;
}

async function processResizeImage() {
  const file = toolState.resizeFile;
  if (!file) return;

  const w = parseInt(document.getElementById('resizeWidth').value);
  const h = parseInt(document.getElementById('resizeHeight').value);
  if (isNaN(w) || isNaN(h) || w < 1 || h < 1) {
    alert('Please enter valid width and height values.');
    return;
  }

  const resultDiv = document.getElementById('resizeResult');
  resultDiv.innerHTML = createLoadingHTML();
  document.getElementById('resizeBtn').disabled = true;

  try {
    const dataUrl = await readFileAsDataURL(file);
    const img = new Image();
    await new Promise(function (resolve, reject) { img.onload = resolve; img.onerror = reject; img.src = dataUrl; });

    const canvas = document.createElement('canvas');
    canvas.width = w;
    canvas.height = h;
    canvas.getContext('2d').drawImage(img, 0, 0, w, h);

    const format = toolState.resizeFormat;
    const ext = format === 'jpeg' ? 'jpg' : format;
    const blob = await new Promise(function (resolve) {
      canvas.toBlob(function (b) { resolve(b); }, 'image/' + format, 0.92);
    });

    processedBlob = blob;
    const baseName = getBaseName(file.name);
    showResultWithDownload(resultDiv, baseName + '-' + w + 'x' + h + '.' + ext, {
      'New Size': w + ' × ' + h + ' px',
      'Format': ext.toUpperCase(),
      'File Size': formatFileSize(blob.size)
    });

  } catch (error) {
    console.error('Resize error:', error);
    resultDiv.innerHTML = '';
    showError(resultDiv, error.message || 'Something went wrong. Please try again.');
    document.getElementById('resizeBtn').disabled = false;
  }
}

/* ============================================================
   TOOL: CROP IMAGE
   ============================================================ */

function renderCropImage(container) {
  const accent = toolState.config.accent;
  container.innerHTML = `
    <div class="tool-upload" id="cropDrop" tabindex="0" role="button" aria-label="Upload image">
      <span class="upload-label">🖼️ Select Image</span>
      <p>Drag &amp; drop an image here, or click to browse</p>
      <input type="file" id="cropInput" accept=".jpg,.jpeg,.png,.webp" />
    </div>
    <div id="cropArea" style="display:none;">
      <div class="tool-options" style="margin-bottom:12px;">
        <div class="option-group">
          <label class="option-label">Aspect Ratio</label>
          <div class="btn-group">
            <button class="btn-choice" onclick="setCropRatio(event,1,1)">1:1</button>
            <button class="btn-choice" onclick="setCropRatio(event,4,3)">4:3</button>
            <button class="btn-choice" onclick="setCropRatio(event,16,9)">16:9</button>
            <button class="btn-choice active" onclick="setCropRatio(event,0,0)">Free</button>
          </div>
        </div>
        <div class="option-group">
          <label class="option-label">Crop Region (px)</label>
          <div style="display:grid;grid-template-columns:1fr 1fr 1fr 1fr;gap:8px;">
            <div><label style="font-size:11px;color:var(--text-secondary);">X</label>
              <input type="number" class="option-input" id="cropX" value="0" min="0" oninput="updateCropFromInputs()" /></div>
            <div><label style="font-size:11px;color:var(--text-secondary);">Y</label>
              <input type="number" class="option-input" id="cropY" value="0" min="0" oninput="updateCropFromInputs()" /></div>
            <div><label style="font-size:11px;color:var(--text-secondary);">Width</label>
              <input type="number" class="option-input" id="cropW" value="100" min="1" oninput="updateCropFromInputs()" /></div>
            <div><label style="font-size:11px;color:var(--text-secondary);">Height</label>
              <input type="number" class="option-input" id="cropH" value="100" min="1" oninput="updateCropFromInputs()" /></div>
          </div>
        </div>
        <div class="option-group">
          <label class="option-label">Output Format</label>
          <div class="btn-group">
            <button class="btn-choice active" onclick="setCropFormat(this,'jpeg')">JPG</button>
            <button class="btn-choice" onclick="setCropFormat(this,'png')">PNG</button>
            <button class="btn-choice" onclick="setCropFormat(this,'webp')">WebP</button>
          </div>
        </div>
      </div>
      <div style="margin-bottom:16px;text-align:center;background:var(--bg-card);border:1px solid var(--border-color);border-radius:12px;overflow:hidden;padding:12px;">
        <canvas id="cropCanvas" style="max-width:100%;border:1px solid var(--border-color);border-radius:4px;cursor:crosshair;"></canvas>
        <p style="font-size:12px;color:var(--text-secondary);margin-top:8px;">Click and drag to select the crop area</p>
      </div>
    </div>
    <button class="btn-process" id="cropBtn" disabled onclick="processCropImage()" style="background:${accent};">
      Crop Image
    </button>
    <div id="cropResult"></div>`;

  toolState.cropFormat = 'jpeg';
  toolState.cropRatioW = 0;
  toolState.cropRatioH = 0;
  toolState.cropSel = { x: 0, y: 0, w: 0, h: 0 };
  toolState.cropDragging = false;

  setupToolDropzone('cropDrop', 'cropInput', 'image', false, async function (files) {
    toolState.cropFile = files[0];
    document.getElementById('cropArea').style.display = 'block';
    document.getElementById('cropBtn').disabled = false;
    await setupCropCanvas(files[0]);
  });
}

async function setupCropCanvas(file) {
  const dataUrl = await readFileAsDataURL(file);
  const img = new Image();
  await new Promise(function (resolve) { img.onload = resolve; img.src = dataUrl; });
  toolState.cropImg = img;

  const maxDisplay = 600;
  let dispW = img.naturalWidth;
  let dispH = img.naturalHeight;
  if (dispW > maxDisplay) {
    dispH = Math.round(img.naturalHeight * (maxDisplay / dispW));
    dispW = maxDisplay;
  }

  const canvas = document.getElementById('cropCanvas');
  canvas.width = dispW;
  canvas.height = dispH;
  toolState.cropDispW = dispW;
  toolState.cropDispH = dispH;
  toolState.cropScale = img.naturalWidth / dispW;
  toolState.cropSel = { x: 0, y: 0, w: dispW, h: dispH };

  updateCropInputsFromSel();
  drawCropCanvas();

  canvas.onmousedown = cropMouseDown;
  canvas.onmousemove = cropMouseMove;
  canvas.onmouseup = cropMouseUp;
}

function drawCropCanvas() {
  const canvas = document.getElementById('cropCanvas');
  if (!canvas || !toolState.cropImg) return;
  const ctx = canvas.getContext('2d');
  const sel = toolState.cropSel;
  const w = canvas.width;
  const h = canvas.height;

  // Draw the image
  ctx.drawImage(toolState.cropImg, 0, 0, w, h);

  // Dim the non-selected area
  ctx.fillStyle = 'rgba(0,0,0,0.45)';
  ctx.fillRect(0, 0, w, h);

  // "Cut out" the selection to show the original
  ctx.globalCompositeOperation = 'destination-out';
  ctx.fillStyle = 'rgba(0,0,0,1)';
  ctx.fillRect(sel.x, sel.y, sel.w, sel.h);
  ctx.globalCompositeOperation = 'destination-over';
  ctx.drawImage(toolState.cropImg, 0, 0, w, h);
  ctx.globalCompositeOperation = 'source-over';

  // Draw selection border
  ctx.strokeStyle = 'white';
  ctx.lineWidth = 2;
  ctx.setLineDash([5, 3]);
  ctx.strokeRect(sel.x, sel.y, sel.w, sel.h);
  ctx.setLineDash([]);
}

function cropMouseDown(event) {
  const rect = event.target.getBoundingClientRect();
  toolState.cropStartX = event.clientX - rect.left;
  toolState.cropStartY = event.clientY - rect.top;
  toolState.cropDragging = true;
  toolState.cropSel = { x: toolState.cropStartX, y: toolState.cropStartY, w: 0, h: 0 };
}

function cropMouseMove(event) {
  if (!toolState.cropDragging) return;
  const rect = event.target.getBoundingClientRect();
  const x = event.clientX - rect.left;
  const y = event.clientY - rect.top;
  let selX = toolState.cropStartX;
  let selY = toolState.cropStartY;
  let selW = x - selX;
  let selH = y - selY;

  if (toolState.cropRatioW && toolState.cropRatioH) {
    selH = selW * (toolState.cropRatioH / toolState.cropRatioW);
  }

  if (selW < 0) { selX += selW; selW = Math.abs(selW); }
  if (selH < 0) { selY += selH; selH = Math.abs(selH); }

  selX = Math.max(0, Math.min(selX, toolState.cropDispW - 1));
  selY = Math.max(0, Math.min(selY, toolState.cropDispH - 1));
  selW = Math.min(selW, toolState.cropDispW - selX);
  selH = Math.min(selH, toolState.cropDispH - selY);

  toolState.cropSel = { x: selX, y: selY, w: selW, h: selH };
  updateCropInputsFromSel();
  drawCropCanvas();
}

function cropMouseUp() {
  toolState.cropDragging = false;
}

function updateCropInputsFromSel() {
  const scale = toolState.cropScale || 1;
  const sel = toolState.cropSel;
  const xEl = document.getElementById('cropX');
  if (xEl) {
    document.getElementById('cropX').value = Math.round(sel.x * scale);
    document.getElementById('cropY').value = Math.round(sel.y * scale);
    document.getElementById('cropW').value = Math.round(sel.w * scale);
    document.getElementById('cropH').value = Math.round(sel.h * scale);
  }
}

function updateCropFromInputs() {
  const scale = toolState.cropScale || 1;
  toolState.cropSel = {
    x: parseFloat(document.getElementById('cropX').value) / scale || 0,
    y: parseFloat(document.getElementById('cropY').value) / scale || 0,
    w: parseFloat(document.getElementById('cropW').value) / scale || 0,
    h: parseFloat(document.getElementById('cropH').value) / scale || 0
  };
  drawCropCanvas();
}

function setCropRatio(event, w, h) {
  document.querySelectorAll('#cropArea .btn-group:first-of-type .btn-choice').forEach(function (b) { b.classList.remove('active'); });
  event.target.classList.add('active');
  toolState.cropRatioW = w;
  toolState.cropRatioH = h;
}

function setCropFormat(button, format) {
  document.querySelectorAll('#cropArea .btn-group:last-of-type .btn-choice').forEach(function (b) { b.classList.remove('active'); });
  button.classList.add('active');
  toolState.cropFormat = format;
}

async function processCropImage() {
  const file = toolState.cropFile;
  if (!file) return;

  const sel = toolState.cropSel;
  const scale = toolState.cropScale || 1;
  const cropX = Math.round(sel.x * scale);
  const cropY = Math.round(sel.y * scale);
  const cropW = Math.round(sel.w * scale);
  const cropH = Math.round(sel.h * scale);

  if (cropW < 1 || cropH < 1) {
    alert('Please drag to select a crop area on the image first.');
    return;
  }

  const resultDiv = document.getElementById('cropResult');
  resultDiv.innerHTML = createLoadingHTML();
  document.getElementById('cropBtn').disabled = true;

  try {
    const canvas = document.createElement('canvas');
    canvas.width = cropW;
    canvas.height = cropH;
    canvas.getContext('2d').drawImage(toolState.cropImg, cropX, cropY, cropW, cropH, 0, 0, cropW, cropH);

    const format = toolState.cropFormat;
    const ext = format === 'jpeg' ? 'jpg' : format;
    const blob = await new Promise(function (resolve) {
      canvas.toBlob(function (b) { resolve(b); }, 'image/' + format, 0.92);
    });

    processedBlob = blob;
    const baseName = getBaseName(file.name);
    showResultWithDownload(resultDiv, baseName + '-cropped.' + ext, {
      'Crop Size': cropW + ' × ' + cropH + ' px',
      'Format': ext.toUpperCase(),
      'File Size': formatFileSize(blob.size)
    });

  } catch (error) {
    console.error('Crop error:', error);
    resultDiv.innerHTML = '';
    showError(resultDiv, error.message || 'Something went wrong. Please try again.');
    document.getElementById('cropBtn').disabled = false;
  }
}

/* ============================================================
   TOOL: CONVERT IMAGE
   Convert between JPG, PNG, WebP
   ============================================================ */

function renderConvertImage(container) {
  const accent = toolState.config.accent;
  container.innerHTML = `
    <div class="tool-upload" id="convertDrop" tabindex="0" role="button" aria-label="Upload image">
      <span class="upload-label">🖼️ Select Image</span>
      <p>Drag &amp; drop an image here, or click to browse</p>
      <input type="file" id="convertInput" accept=".jpg,.jpeg,.png,.webp" />
    </div>
    <div id="convertFileInfo" style="margin-bottom:16px;"></div>
    <div class="tool-options" id="convertOptions" style="display:none;">
      <div class="option-group">
        <label class="option-label">Convert To</label>
        <div class="btn-group">
          <button class="btn-choice active" onclick="setConvertFormat(this,'jpeg')">JPG</button>
          <button class="btn-choice" onclick="setConvertFormat(this,'png')">PNG</button>
          <button class="btn-choice" onclick="setConvertFormat(this,'webp')">WebP</button>
        </div>
      </div>
    </div>
    <button class="btn-process" id="convertBtn" disabled onclick="processConvertImage()" style="background:${accent};">
      Convert Image
    </button>
    <div id="convertResult"></div>`;

  toolState.convertFormat = 'jpeg';

  setupToolDropzone('convertDrop', 'convertInput', 'image', false, function (files) {
    toolState.convertFile = files[0];
    document.getElementById('convertOptions').style.display = 'block';
    document.getElementById('convertBtn').disabled = false;
    document.getElementById('convertFileInfo').innerHTML =
      `<div class="file-item"><span class="file-item-icon">🖼️</span>
       <span class="file-item-name">${files[0].name}</span>
       <span class="file-item-size">${formatFileSize(files[0].size)}</span></div>`;
  });
}

function setConvertFormat(button, format) {
  document.querySelectorAll('#convertOptions .btn-choice').forEach(function (b) { b.classList.remove('active'); });
  button.classList.add('active');
  toolState.convertFormat = format;
}

async function processConvertImage() {
  const file = toolState.convertFile;
  if (!file) return;

  const resultDiv = document.getElementById('convertResult');
  resultDiv.innerHTML = createLoadingHTML();
  document.getElementById('convertBtn').disabled = true;

  try {
    const dataUrl = await readFileAsDataURL(file);
    const img = new Image();
    await new Promise(function (resolve, reject) { img.onload = resolve; img.onerror = reject; img.src = dataUrl; });

    const canvas = document.createElement('canvas');
    canvas.width = img.naturalWidth;
    canvas.height = img.naturalHeight;
    const ctx = canvas.getContext('2d');

    const format = toolState.convertFormat;
    if (format === 'jpeg') {
      ctx.fillStyle = '#FFFFFF'; // Fill white background for JPG (no transparency)
      ctx.fillRect(0, 0, canvas.width, canvas.height);
    }
    ctx.drawImage(img, 0, 0);

    const ext = format === 'jpeg' ? 'jpg' : format;
    const blob = await new Promise(function (resolve) {
      canvas.toBlob(function (b) { resolve(b); }, 'image/' + format, 0.92);
    });

    processedBlob = blob;
    const baseName = getBaseName(file.name);
    showResultWithDownload(resultDiv, baseName + '.' + ext, {
      'From': getExtension(file.name).toUpperCase(),
      'To': ext.toUpperCase(),
      'File Size': formatFileSize(blob.size)
    });

  } catch (error) {
    console.error('Convert error:', error);
    resultDiv.innerHTML = '';
    showError(resultDiv, error.message || 'Something went wrong. Please try again.');
    document.getElementById('convertBtn').disabled = false;
  }
}

/* ============================================================
   TOOL: ENHANCE IMAGE
   Adjust brightness, contrast, saturation, sharpness
   ============================================================ */

function renderEnhanceImage(container) {
  const accent = toolState.config.accent;
  container.innerHTML = `
    <div class="tool-upload" id="enhanceDrop" tabindex="0" role="button" aria-label="Upload image">
      <span class="upload-label">🖼️ Select Image</span>
      <p>Drag &amp; drop an image here, or click to browse</p>
      <input type="file" id="enhanceInput" accept=".jpg,.jpeg,.png,.webp" />
    </div>
    <div id="enhanceArea" style="display:none;">
      <div class="image-compare" id="enhanceCompare">
        <div class="compare-pane">
          <div class="compare-label">Original</div>
          <canvas id="enhanceOrigCanvas"></canvas>
        </div>
        <div class="compare-pane">
          <div class="compare-label">Preview</div>
          <canvas id="enhanceOutCanvas"></canvas>
        </div>
      </div>
      <div class="tool-options">
        <div class="option-group">
          <label class="option-label">Brightness</label>
          <div class="range-group">
            <input type="range" id="enhBrightness" min="-100" max="100" value="0"
              oninput="applyEnhancement()" aria-label="Brightness" style="accent-color:${accent};" />
            <span class="range-value" id="enhBrightnessVal">0</span>
          </div>
        </div>
        <div class="option-group">
          <label class="option-label">Contrast</label>
          <div class="range-group">
            <input type="range" id="enhContrast" min="-100" max="100" value="0"
              oninput="applyEnhancement()" aria-label="Contrast" style="accent-color:${accent};" />
            <span class="range-value" id="enhContrastVal">0</span>
          </div>
        </div>
        <div class="option-group">
          <label class="option-label">Saturation</label>
          <div class="range-group">
            <input type="range" id="enhSaturation" min="-100" max="100" value="0"
              oninput="applyEnhancement()" aria-label="Saturation" style="accent-color:${accent};" />
            <span class="range-value" id="enhSaturationVal">0</span>
          </div>
        </div>
        <div class="option-group">
          <label class="option-label">Sharpness</label>
          <div class="range-group">
            <input type="range" id="enhSharpness" min="0" max="10" value="0"
              oninput="applyEnhancement()" aria-label="Sharpness" style="accent-color:${accent};" />
            <span class="range-value" id="enhSharpnessVal">0</span>
          </div>
        </div>
        <div class="option-group">
          <label class="option-label">Output Format</label>
          <div class="btn-group">
            <button class="btn-choice active" onclick="setEnhanceFormat(this,'jpeg')">JPG</button>
            <button class="btn-choice" onclick="setEnhanceFormat(this,'png')">PNG</button>
            <button class="btn-choice" onclick="setEnhanceFormat(this,'webp')">WebP</button>
          </div>
        </div>
      </div>
    </div>
    <button class="btn-process" id="enhanceBtn" disabled onclick="processEnhanceImage()" style="background:${accent};">
      Apply Enhancements
    </button>
    <div id="enhanceResult"></div>`;

  toolState.enhanceFormat = 'jpeg';

  setupToolDropzone('enhanceDrop', 'enhanceInput', 'image', false, async function (files) {
    toolState.enhanceFile = files[0];
    document.getElementById('enhanceArea').style.display = 'block';
    document.getElementById('enhanceBtn').disabled = false;
    await loadEnhanceImage(files[0]);
  });
}

async function loadEnhanceImage(file) {
  const dataUrl = await readFileAsDataURL(file);
  const img = new Image();
  await new Promise(function (resolve) { img.onload = resolve; img.src = dataUrl; });
  toolState.enhanceImg = img;

  const maxW = 400;
  let w = img.naturalWidth;
  let h = img.naturalHeight;
  if (w > maxW) { h = Math.round(h * (maxW / w)); w = maxW; }
  toolState.enhanceDispW = w;
  toolState.enhanceDispH = h;

  const orig = document.getElementById('enhanceOrigCanvas');
  orig.width = w; orig.height = h;
  orig.style.width = '100%'; orig.style.height = 'auto';
  orig.getContext('2d').drawImage(img, 0, 0, w, h);

  const out = document.getElementById('enhanceOutCanvas');
  out.width = w; out.height = h;
  out.style.width = '100%'; out.style.height = 'auto';
  out.getContext('2d').drawImage(img, 0, 0, w, h);
}

function setEnhanceFormat(button, format) {
  document.querySelectorAll('#enhanceArea .btn-group .btn-choice').forEach(function (b) { b.classList.remove('active'); });
  button.classList.add('active');
  toolState.enhanceFormat = format;
}

function applyEnhancement() {
  const outCanvas = document.getElementById('enhanceOutCanvas');
  if (!outCanvas || !toolState.enhanceImg) return;

  const img = toolState.enhanceImg;
  const w = toolState.enhanceDispW;
  const h = toolState.enhanceDispH;
  const ctx = outCanvas.getContext('2d');
  ctx.drawImage(img, 0, 0, w, h);

  const brightness  = parseInt(document.getElementById('enhBrightness').value);
  const contrast    = parseInt(document.getElementById('enhContrast').value);
  const saturation  = parseInt(document.getElementById('enhSaturation').value);
  const sharpness   = parseInt(document.getElementById('enhSharpness').value);

  document.getElementById('enhBrightnessVal').textContent = brightness;
  document.getElementById('enhContrastVal').textContent = contrast;
  document.getElementById('enhSaturationVal').textContent = saturation;
  document.getElementById('enhSharpnessVal').textContent = sharpness;

  applyPixelAdjustments(ctx, w, h, brightness, contrast, saturation);
  if (sharpness > 0) { applySharpness(ctx, w, h, sharpness * 0.3); }
}

// Apply brightness, contrast, saturation via pixel manipulation
function applyPixelAdjustments(ctx, w, h, brightness, contrast, saturation) {
  const imageData = ctx.getImageData(0, 0, w, h);
  const data = imageData.data;
  const contrastFactor = (259 * (contrast + 255)) / (255 * (259 - contrast));
  const satFactor = (saturation + 100) / 100;

  for (let i = 0; i < data.length; i += 4) {
    let r = data[i];
    let g = data[i + 1];
    let b = data[i + 2];

    // Brightness
    r += brightness; g += brightness; b += brightness;
    // Contrast
    r = contrastFactor * (r - 128) + 128;
    g = contrastFactor * (g - 128) + 128;
    b = contrastFactor * (b - 128) + 128;
    // Saturation
    const gray = 0.2126 * r + 0.7152 * g + 0.0722 * b;
    r = gray + satFactor * (r - gray);
    g = gray + satFactor * (g - gray);
    b = gray + satFactor * (b - gray);

    data[i]     = Math.max(0, Math.min(255, r));
    data[i + 1] = Math.max(0, Math.min(255, g));
    data[i + 2] = Math.max(0, Math.min(255, b));
  }
  ctx.putImageData(imageData, 0, 0);
}

// Simple unsharp mask for sharpness
function applySharpness(ctx, w, h, amount) {
  const imageData = ctx.getImageData(0, 0, w, h);
  const src = new Uint8ClampedArray(imageData.data);
  const dst = imageData.data;
  const k = [0, -1, 0, -1, 4 + amount, -1, 0, -1, 0]; // Sharpening kernel

  for (let y = 1; y < h - 1; y++) {
    for (let x = 1; x < w - 1; x++) {
      const idx = (y * w + x) * 4;
      for (let c = 0; c < 3; c++) {
        let val = 0;
        for (let ky = -1; ky <= 1; ky++) {
          for (let kx = -1; kx <= 1; kx++) {
            val += src[((y + ky) * w + (x + kx)) * 4 + c] * k[(ky + 1) * 3 + (kx + 1)];
          }
        }
        dst[idx + c] = Math.max(0, Math.min(255, val));
      }
    }
  }
  ctx.putImageData(imageData, 0, 0);
}

async function processEnhanceImage() {
  const file = toolState.enhanceFile;
  if (!file) return;

  const resultDiv = document.getElementById('enhanceResult');
  resultDiv.innerHTML = createLoadingHTML();
  document.getElementById('enhanceBtn').disabled = true;

  try {
    // Apply adjustments to the FULL resolution image
    const img = toolState.enhanceImg;
    const fullCanvas = document.createElement('canvas');
    fullCanvas.width = img.naturalWidth;
    fullCanvas.height = img.naturalHeight;
    const ctx = fullCanvas.getContext('2d');
    ctx.drawImage(img, 0, 0);

    const brightness = parseInt(document.getElementById('enhBrightness').value);
    const contrast   = parseInt(document.getElementById('enhContrast').value);
    const saturation = parseInt(document.getElementById('enhSaturation').value);
    const sharpness  = parseInt(document.getElementById('enhSharpness').value);

    applyPixelAdjustments(ctx, img.naturalWidth, img.naturalHeight, brightness, contrast, saturation);
    if (sharpness > 0) { applySharpness(ctx, img.naturalWidth, img.naturalHeight, sharpness * 0.3); }

    const format = toolState.enhanceFormat;
    const ext = format === 'jpeg' ? 'jpg' : format;
    const blob = await new Promise(function (resolve) {
      fullCanvas.toBlob(function (b) { resolve(b); }, 'image/' + format, 0.92);
    });

    processedBlob = blob;
    const baseName = getBaseName(file.name);
    showResultWithDownload(resultDiv, baseName + '-enhanced.' + ext, {
      'Format': ext.toUpperCase(),
      'Output Size': formatFileSize(blob.size)
    });

  } catch (error) {
    console.error('Enhance error:', error);
    resultDiv.innerHTML = '';
    showError(resultDiv, error.message || 'Something went wrong. Please try again.');
    document.getElementById('enhanceBtn').disabled = false;
  }
}

/* ============================================================
   TOOL: SCAN ENHANCE
   Improve photographed documents using contrast/brightness
   Note: Standard image processing only – not AI
   ============================================================ */

function renderScanEnhance(container) {
  const accent = toolState.config.accent;
  container.innerHTML = `
    <div class="info-box">Upload a photo of a document to improve its clarity using brightness and contrast adjustments. This is standard image processing, not AI.</div>
    <div class="tool-upload" id="scanDrop" tabindex="0" role="button" aria-label="Upload document photo">
      <span class="upload-label">📷 Select Document Photo</span>
      <p>Drag &amp; drop your image here, or click to browse</p>
      <input type="file" id="scanInput" accept=".jpg,.jpeg,.png,.webp" />
    </div>
    <div id="scanArea" style="display:none;">
      <div class="image-compare">
        <div class="compare-pane">
          <div class="compare-label">Original</div>
          <canvas id="scanOrigCanvas" style="width:100%;height:auto;"></canvas>
        </div>
        <div class="compare-pane">
          <div class="compare-label">Enhanced</div>
          <canvas id="scanOutCanvas" style="width:100%;height:auto;"></canvas>
        </div>
      </div>
      <div class="tool-options">
        <div class="option-group">
          <label class="option-label">Mode</label>
          <div class="btn-group">
            <button class="btn-choice active" onclick="setScanMode(this,'bw')">Black &amp; White</button>
            <button class="btn-choice" onclick="setScanMode(this,'color')">Color</button>
          </div>
        </div>
        <div class="option-group">
          <label class="option-label">Contrast</label>
          <div class="range-group">
            <input type="range" id="scanContrast" min="0" max="100" value="50"
              oninput="applyScanEnhancement()" style="accent-color:${accent};" aria-label="Contrast" />
            <span class="range-value" id="scanContrastVal">50</span>
          </div>
        </div>
        <div class="option-group">
          <label class="option-label">Brightness</label>
          <div class="range-group">
            <input type="range" id="scanBrightness" min="-80" max="80" value="10"
              oninput="applyScanEnhancement()" style="accent-color:${accent};" aria-label="Brightness" />
            <span class="range-value" id="scanBrightnessVal">10</span>
          </div>
        </div>
        <div class="option-group">
          <label class="option-label">Sharpness</label>
          <div class="range-group">
            <input type="range" id="scanSharpness" min="0" max="10" value="3"
              oninput="applyScanEnhancement()" style="accent-color:${accent};" aria-label="Sharpness" />
            <span class="range-value" id="scanSharpnessVal">3</span>
          </div>
        </div>
        <div class="option-group">
          <label class="option-label">Output Format</label>
          <div class="btn-group">
            <button class="btn-choice active" onclick="setScanFormat(this,'jpeg')">JPG</button>
            <button class="btn-choice" onclick="setScanFormat(this,'png')">PNG</button>
          </div>
        </div>
      </div>
    </div>
    <button class="btn-process" id="scanBtn" disabled onclick="processScanEnhance()" style="background:${accent};">
      Enhance Document
    </button>
    <div id="scanResult"></div>`;

  toolState.scanMode = 'bw';
  toolState.scanFormat = 'jpeg';

  setupToolDropzone('scanDrop', 'scanInput', 'image', false, async function (files) {
    toolState.scanFile = files[0];
    document.getElementById('scanArea').style.display = 'block';
    document.getElementById('scanBtn').disabled = false;
    await loadScanImage(files[0]);
    applyScanEnhancement();
  });
}

async function loadScanImage(file) {
  const dataUrl = await readFileAsDataURL(file);
  const img = new Image();
  await new Promise(function (resolve) { img.onload = resolve; img.src = dataUrl; });
  toolState.scanImg = img;

  const maxW = 400;
  let w = img.naturalWidth;
  let h = img.naturalHeight;
  if (w > maxW) { h = Math.round(h * (maxW / w)); w = maxW; }
  toolState.scanDispW = w;
  toolState.scanDispH = h;

  const orig = document.getElementById('scanOrigCanvas');
  orig.width = w; orig.height = h;
  orig.getContext('2d').drawImage(img, 0, 0, w, h);

  const out = document.getElementById('scanOutCanvas');
  out.width = w; out.height = h;
}

function setScanMode(button, mode) {
  document.querySelectorAll('#scanArea .btn-group:first-of-type .btn-choice').forEach(function (b) { b.classList.remove('active'); });
  button.classList.add('active');
  toolState.scanMode = mode;
  applyScanEnhancement();
}

function setScanFormat(button, format) {
  document.querySelectorAll('#scanArea .btn-group:last-of-type .btn-choice').forEach(function (b) { b.classList.remove('active'); });
  button.classList.add('active');
  toolState.scanFormat = format;
}

function applyScanEnhancement() {
  const out = document.getElementById('scanOutCanvas');
  if (!out || !toolState.scanImg) return;

  const img = toolState.scanImg;
  const w = toolState.scanDispW;
  const h = toolState.scanDispH;
  const ctx = out.getContext('2d');
  ctx.drawImage(img, 0, 0, w, h);

  const contrast   = parseInt(document.getElementById('scanContrast').value);
  const brightness = parseInt(document.getElementById('scanBrightness').value);
  const sharpness  = parseInt(document.getElementById('scanSharpness').value);
  document.getElementById('scanContrastVal').textContent = contrast;
  document.getElementById('scanBrightnessVal').textContent = brightness;
  document.getElementById('scanSharpnessVal').textContent = sharpness;

  applyPixelAdjustments(ctx, w, h, brightness, contrast, 0);

  if (toolState.scanMode === 'bw') {
    const imageData = ctx.getImageData(0, 0, w, h);
    const data = imageData.data;
    for (let i = 0; i < data.length; i += 4) {
      const gray = 0.2126 * data[i] + 0.7152 * data[i + 1] + 0.0722 * data[i + 2];
      data[i] = data[i + 1] = data[i + 2] = Math.max(0, Math.min(255, gray));
    }
    ctx.putImageData(imageData, 0, 0);
  }

  if (sharpness > 0) { applySharpness(ctx, w, h, sharpness * 0.3); }
}

async function processScanEnhance() {
  const file = toolState.scanFile;
  if (!file) return;

  const resultDiv = document.getElementById('scanResult');
  resultDiv.innerHTML = createLoadingHTML();
  document.getElementById('scanBtn').disabled = true;

  try {
    const img = toolState.scanImg;
    const fullCanvas = document.createElement('canvas');
    fullCanvas.width = img.naturalWidth;
    fullCanvas.height = img.naturalHeight;
    const ctx = fullCanvas.getContext('2d');
    ctx.drawImage(img, 0, 0);

    const contrast   = parseInt(document.getElementById('scanContrast').value);
    const brightness = parseInt(document.getElementById('scanBrightness').value);
    const sharpness  = parseInt(document.getElementById('scanSharpness').value);

    applyPixelAdjustments(ctx, img.naturalWidth, img.naturalHeight, brightness, contrast, 0);

    if (toolState.scanMode === 'bw') {
      const imageData = ctx.getImageData(0, 0, img.naturalWidth, img.naturalHeight);
      const data = imageData.data;
      for (let i = 0; i < data.length; i += 4) {
        const gray = 0.2126 * data[i] + 0.7152 * data[i + 1] + 0.0722 * data[i + 2];
        data[i] = data[i + 1] = data[i + 2] = Math.max(0, Math.min(255, gray));
      }
      ctx.putImageData(imageData, 0, 0);
    }

    if (sharpness > 0) { applySharpness(ctx, img.naturalWidth, img.naturalHeight, sharpness * 0.3); }

    const format = toolState.scanFormat;
    const ext = format === 'jpeg' ? 'jpg' : format;
    const blob = await new Promise(function (resolve) {
      fullCanvas.toBlob(function (b) { resolve(b); }, 'image/' + format, 0.94);
    });

    processedBlob = blob;
    const baseName = getBaseName(file.name);
    showResultWithDownload(resultDiv, baseName + '-scan.' + ext, {
      'Mode': toolState.scanMode === 'bw' ? 'Black & White' : 'Color',
      'Output Size': formatFileSize(blob.size)
    });

  } catch (error) {
    console.error('Scan enhance error:', error);
    resultDiv.innerHTML = '';
    showError(resultDiv, error.message || 'Something went wrong. Please try again.');
    document.getElementById('scanBtn').disabled = false;
  }
}

/* ============================================================
   TOOL: MERGE DOCUMENTS
   Combines PDFs and images (JPG, PNG, WEBP) into one PDF.
   Files are processed in the exact order shown in the list.
   ============================================================ */

function renderMergeDocuments(container) {
  const accent = toolState.config.accent;
  toolState.mergeDocsFiles = [];

  container.innerHTML = `
    <div class="info-box">Add PDFs and images in any order. Supported formats: PDF, JPG, PNG, WEBP. Each image becomes one page; PDFs keep all their original pages.</div>

    <div class="tool-upload" id="mergeDocsDrop" tabindex="0" role="button" aria-label="Upload PDF or image files">
      <span class="upload-label">📂 Add Files</span>
      <p>Drag &amp; drop PDFs or images here, or click to browse</p>
      <input type="file" id="mergeDocsInput" multiple accept=".pdf,.jpg,.jpeg,.png,.webp" />
    </div>

    <div id="mergeDocsFileListWrap" style="display:none; margin-bottom:12px;">
      <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:8px;">
        <span id="mergeDocsFileCount" style="font-size:13px;font-weight:600;color:var(--text-secondary);"></span>
        <div style="display:flex;gap:8px;">
          <button class="btn-add-more" id="mergeDocsAddMoreBtn" onclick="mergeDocsPickMore()" style="color:${accent};">
            + Add More Files
          </button>
          <button class="btn-clear-all-files" onclick="mergeDocsClearAll()" style="color:var(--text-secondary);">
            Clear All
          </button>
        </div>
      </div>
      <ul id="mergeDocsOrderedList" class="merge-file-list"></ul>
    </div>

    <button class="btn-process" id="mergeDocsBtn" disabled onclick="processMergeDocuments()" style="background:${accent};">
      Merge Documents
    </button>
    <div id="mergeDocsResult"></div>

    <p style="font-size:12px;color:var(--text-secondary);text-align:center;margin-top:12px;">🔒 Processed locally in your browser. Files are not uploaded to a server for processing.</p>`;

  // Hidden secondary input for "Add More Files"
  const moreInput = document.createElement('input');
  moreInput.type = 'file';
  moreInput.id = 'mergeDocsMoreInput';
  moreInput.multiple = true;
  moreInput.accept = '.pdf,.jpg,.jpeg,.png,.webp';
  moreInput.style.display = 'none';
  moreInput.addEventListener('change', function () {
    const newFiles = mergeDocsValidateFiles(Array.from(this.files));
    if (newFiles.length > 0) mergeDocsAddFiles(newFiles);
    this.value = '';
  });
  container.appendChild(moreInput);

  // Main drop zone — validates and appends files
  const dropZone = document.getElementById('mergeDocsDrop');
  const input = document.getElementById('mergeDocsInput');

  dropZone.addEventListener('click', function () { input.click(); });
  dropZone.addEventListener('keydown', function (e) {
    if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); input.click(); }
  });
  input.addEventListener('change', function () {
    const files = mergeDocsValidateFiles(Array.from(this.files));
    if (files.length > 0) mergeDocsAddFiles(files);
    this.value = '';
  });
  dropZone.addEventListener('dragenter', function (e) { e.preventDefault(); dropZone.classList.add('drag-over'); });
  dropZone.addEventListener('dragover', function (e) { e.preventDefault(); });
  dropZone.addEventListener('dragleave', function (e) {
    if (!dropZone.contains(e.relatedTarget)) dropZone.classList.remove('drag-over');
  });
  dropZone.addEventListener('drop', function (e) {
    e.preventDefault();
    dropZone.classList.remove('drag-over');
    const files = mergeDocsValidateFiles(Array.from(e.dataTransfer.files));
    if (files.length > 0) mergeDocsAddFiles(files);
  });
}

// Validate files for Merge Documents (accepts PDF and images)
function mergeDocsValidateFiles(files) {
  const valid = [];
  for (const file of files) {
    if (isPdf(file) || isImage(file)) {
      valid.push(file);
    } else {
      alert('"' + file.name + '" is not supported. Please use PDF, JPG, PNG, or WEBP files.');
    }
  }
  return valid;
}

function mergeDocsPickMore() {
  const input = document.getElementById('mergeDocsMoreInput');
  if (input) input.click();
}

function mergeDocsAddFiles(newFiles) {
  newFiles.forEach(function (file) {
    toolState.mergeDocsFiles.push(file);
  });
  renderMergeDocsFileList();
}

function mergeDocsRemoveFile(index) {
  toolState.mergeDocsFiles.splice(index, 1);
  renderMergeDocsFileList();
}

function mergeDocsMoveUp(index) {
  if (index === 0) return;
  const tmp = toolState.mergeDocsFiles[index - 1];
  toolState.mergeDocsFiles[index - 1] = toolState.mergeDocsFiles[index];
  toolState.mergeDocsFiles[index] = tmp;
  renderMergeDocsFileList();
}

function mergeDocsMoveDown(index) {
  const files = toolState.mergeDocsFiles;
  if (index === files.length - 1) return;
  const tmp = files[index + 1];
  files[index + 1] = files[index];
  files[index] = tmp;
  renderMergeDocsFileList();
}

function mergeDocsClearAll() {
  toolState.mergeDocsFiles = [];
  renderMergeDocsFileList();
}

function renderMergeDocsFileList() {
  const files = toolState.mergeDocsFiles;
  const wrap = document.getElementById('mergeDocsFileListWrap');
  const list = document.getElementById('mergeDocsOrderedList');
  const countEl = document.getElementById('mergeDocsFileCount');
  const btn = document.getElementById('mergeDocsBtn');

  if (!wrap || !list) return;

  if (files.length === 0) {
    wrap.style.display = 'none';
    if (btn) btn.disabled = true;
    return;
  }

  wrap.style.display = 'block';
  countEl.textContent = files.length + ' file' + (files.length !== 1 ? 's' : '') + ' selected';
  btn.disabled = files.length < 1;

  list.innerHTML = '';
  files.forEach(function (file, index) {
    const icon = isPdf(file) ? '📄' : '🖼️';
    const li = document.createElement('li');
    li.className = 'merge-file-item';
    li.innerHTML = `
      <span class="merge-file-order">${index + 1}</span>
      <span class="file-item-icon">${icon}</span>
      <span class="file-item-name" title="${file.name}">${file.name}</span>
      <span class="file-item-size">${formatFileSize(file.size)}</span>
      <div class="merge-file-actions">
        <button class="merge-btn-order" onclick="mergeDocsMoveUp(${index})"
          ${index === 0 ? 'disabled' : ''} title="Move up" aria-label="Move up">↑</button>
        <button class="merge-btn-order" onclick="mergeDocsMoveDown(${index})"
          ${index === files.length - 1 ? 'disabled' : ''} title="Move down" aria-label="Move down">↓</button>
        <button class="merge-btn-remove" onclick="mergeDocsRemoveFile(${index})"
          title="Remove" aria-label="Remove file">×</button>
      </div>`;
    list.appendChild(li);
  });
}

async function processMergeDocuments() {
  const files = toolState.mergeDocsFiles;
  if (!files || files.length < 1) {
    alert('Please add at least one file.');
    return;
  }

  const resultDiv = document.getElementById('mergeDocsResult');
  resultDiv.innerHTML = createLoadingHTML('Merging documents…');
  document.getElementById('mergeDocsBtn').disabled = true;

  try {
    const PDFLib = await loadPdfLib();
    const { PDFDocument } = PDFLib;

    const mergedPdf = await PDFDocument.create();
    let totalPages = 0;

    for (let i = 0; i < files.length; i++) {
      const file = files[i];

      if (isPdf(file)) {
        // Embed all pages from the PDF
        let arrayBuffer;
        try {
          arrayBuffer = await readFileAsArrayBuffer(file);
        } catch (e) {
          throw new Error('Could not read "' + file.name + '".');
        }
        let srcDoc;
        try {
          srcDoc = await PDFDocument.load(arrayBuffer, { ignoreEncryption: true });
        } catch (e) {
          throw new Error('"' + file.name + '" could not be opened. It may be password-protected or corrupted.');
        }
        const copiedPages = await mergedPdf.copyPages(srcDoc, srcDoc.getPageIndices());
        copiedPages.forEach(function (page) { mergedPdf.addPage(page); });
        totalPages += copiedPages.length;

      } else {
        // It's an image — embed as a single PDF page
        const ext = getExtension(file.name);
        let pdfImage;

        if (ext === 'jpg' || ext === 'jpeg') {
          const arrayBuffer = await readFileAsArrayBuffer(file);
          pdfImage = await mergedPdf.embedJpg(arrayBuffer);
        } else if (ext === 'png') {
          const arrayBuffer = await readFileAsArrayBuffer(file);
          pdfImage = await mergedPdf.embedPng(arrayBuffer);
        } else {
          // WEBP or other — convert to PNG via canvas
          const dataUrl = await readFileAsDataURL(file);
          const pngBlob = await convertImageToBlob(dataUrl, 'image/png', 1.0);
          const pngBuffer = await pngBlob.arrayBuffer();
          pdfImage = await mergedPdf.embedPng(pngBuffer);
        }

        // Use the image's natural dimensions as the page size (preserves aspect ratio)
        const { width, height } = pdfImage;
        const page = mergedPdf.addPage([width, height]);
        page.drawImage(pdfImage, { x: 0, y: 0, width: width, height: height });
        totalPages += 1;
      }
    }

    const pdfBytes = await mergedPdf.save();
    processedBlob = new Blob([pdfBytes], { type: 'application/pdf' });

    showResultWithDownload(resultDiv, 'merged-documents.pdf', {
      'Files Merged': files.length,
      'Total Pages': totalPages,
      'Output Size': formatFileSize(processedBlob.size)
    });

  } catch (error) {
    console.error('Merge Documents error:', error);
    resultDiv.innerHTML = '';
    showError(resultDiv, error.message || 'Something went wrong while merging. Please try again.');
    document.getElementById('mergeDocsBtn').disabled = false;
  }
}


/* ============================================================
   HELPER: HTML escaping (used by Privacy Check report)
   ============================================================ */

function escapeHtml(str) {
  if (str === null || str === undefined) return '';
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#039;');
}

/* ============================================================
   TOOL: PDF PRIVACY CHECK  (also branded "Share Safely")
   Scans a PDF for potentially sensitive information before sharing.
   All processing is local — no uploads, no external services.

   Libraries used:
     • pdf.js  → text extraction, metadata, annotations, attachments
     • pdf-lib → structured metadata read/write, form field access,
                  page-level annotation array manipulation
   ============================================================ */

function renderPrivacyCheck(container) {
  const accent = toolState.config.accent;

  container.innerHTML = `
    <p style="font-size:14px;color:var(--text-secondary);margin-bottom:20px;line-height:1.6;">
      Check your PDF for potentially sensitive information before sharing it.
      All processing happens locally in your browser — your file is never uploaded to a server.
    </p>

    <div class="tool-upload" id="privacyDrop" tabindex="0" role="button" aria-label="Upload PDF file">
      <span class="upload-label">🔍 Select PDF to Scan</span>
      <p>Drag &amp; drop your PDF here, or click to browse</p>
      <input type="file" id="privacyInput" accept=".pdf" />
    </div>

    <div id="privacyFileInfo" style="margin-bottom:12px;"></div>

    <button class="btn-process" id="privacyScanBtn" disabled onclick="processPrivacyCheck()"
      style="background:${accent};">
      🔍 Scan PDF
    </button>

    <div id="privacyResult"></div>

    <p style="font-size:12px;color:var(--text-secondary);text-align:center;margin-top:16px;">
      🔒 Your PDF is processed locally in your browser and is not uploaded to an alyxfiles server for processing.
    </p>`;

  setupToolDropzone('privacyDrop', 'privacyInput', 'pdf', false, function (files) {
    toolState.privacyFile = files[0];
    document.getElementById('privacyScanBtn').disabled = false;
    document.getElementById('privacyFileInfo').innerHTML =
      `<div class="file-item">
        <span class="file-item-icon">📄</span>
        <span class="file-item-name">${escapeHtml(files[0].name)}</span>
        <span class="file-item-size">${formatFileSize(files[0].size)}</span>
      </div>`;
    // Clear any previous report
    document.getElementById('privacyResult').innerHTML = '';
  });
}

/* ─── Main scan function ─────────────────────────────────── */

async function processPrivacyCheck() {
  const file = toolState.privacyFile;
  if (!file) return;

  const resultDiv = document.getElementById('privacyResult');
  resultDiv.innerHTML = createLoadingHTML('Scanning PDF…');
  document.getElementById('privacyScanBtn').disabled = true;

  try {
    // Load both libraries in parallel for speed
    const [PDFLib, pdfjsLib] = await Promise.all([loadPdfLib(), loadPdfJs()]);
    const { PDFDocument } = PDFLib;

    const arrayBuffer = await readFileAsArrayBuffer(file);

    // ── Load with pdf-lib (metadata, form fields) ──
    let pdfLibDoc = null;
    let pdfLibLoadError = null;
    try {
      pdfLibDoc = await PDFDocument.load(arrayBuffer.slice(0), {
        ignoreEncryption: true,
        updateMetadata: false
      });
    } catch (e) {
      pdfLibLoadError = e.message || 'Could not open with editing library';
    }

    // ── Load with pdf.js (text, annotations, attachments) ──
    let pdfjsDoc = null;
    let pdfjsLoadError = null;
    try {
      pdfjsDoc = await pdfjsLib.getDocument({ data: arrayBuffer.slice(0) }).promise;
    } catch (e) {
      pdfjsLoadError = e.message || 'Could not open with rendering library';
    }

    if (!pdfLibDoc && !pdfjsDoc) {
      throw new Error(
        'Could not open this PDF. It may be password-protected, corrupted, or in an unsupported format.'
      );
    }

    // Save for cleanup use — never modify the original buffer
    toolState.privacyScanFile = file;
    toolState.privacyArrayBuffer = arrayBuffer;

    /* ═══════════════════════════════════════════════════════
       SECTION 1: Document metadata (pdf-lib)
       Reads standard Info dict fields.
    ═══════════════════════════════════════════════════════ */
    const metadata = {};
    let metadataError = null;

    if (pdfLibDoc) {
      try {
        metadata.title       = pdfLibDoc.getTitle()            || '';
        metadata.author      = pdfLibDoc.getAuthor()           || '';
        metadata.subject     = pdfLibDoc.getSubject()          || '';
        metadata.keywords    = pdfLibDoc.getKeywords()         || '';
        metadata.creator     = pdfLibDoc.getCreator()          || '';
        metadata.producer    = pdfLibDoc.getProducer()         || '';
        const cd = pdfLibDoc.getCreationDate();
        metadata.creationDate = cd ? cd.toISOString() : '';
        const md = pdfLibDoc.getModificationDate();
        metadata.modDate     = md ? md.toISOString() : '';
      } catch (e) {
        metadataError = e.message || 'Error reading metadata';
      }
    } else {
      metadataError = pdfLibLoadError;
    }

    /* ═══════════════════════════════════════════════════════
       SECTION 2: Text content + pattern matching (pdf.js)
       Extracts all selectable text and scans for common
       sensitive patterns.
    ═══════════════════════════════════════════════════════ */
    const textMatches = { emails: [], phones: [], aadhaar: [], pan: [] };
    let textError     = null;
    let isImagePdf    = false;
    let pageCount     = 0;

    if (pdfjsDoc) {
      pageCount = pdfjsDoc.numPages;
      let allText     = '';
      let pagesWithText = 0;

      for (let i = 1; i <= pageCount; i++) {
        try {
          const page        = await pdfjsDoc.getPage(i);
          const textContent = await page.getTextContent();
          const pageText    = textContent.items.map(function (item) { return item.str; }).join(' ');
          if (pageText.trim().length > 0) pagesWithText++;
          allText += pageText + '\n';
        } catch (e) {
          // Skip pages that fail; don't abort the whole scan
        }
      }

      if (pagesWithText === 0 && pageCount > 0) {
        isImagePdf = true;
      }

      if (allText.trim().length > 0) {
        // Email addresses
        const emailRx = /\b[A-Za-z0-9._%+\-]+@[A-Za-z0-9.\-]+\.[A-Za-z]{2,}\b/g;
        textMatches.emails = privacyUniqueMatches(allText.match(emailRx));

        // Phone numbers — India-aware (starts 6-9, 10 digits) and
        // international formats (+CC NNNNNNNN) as well as XX-XXX-XXXX style
        const phoneRx = /(?:\+91[\s\-]?)?(?:\(0\d{1,4}\)[\s\-]?)?\b[6-9]\d{9}\b|\b\d{3}[\s\-\.]\d{3}[\s\-\.]\d{4}\b|\+\d{1,3}[\s\-]\d{6,12}\b/g;
        textMatches.phones = privacyUniqueMatches(
          (allText.match(phoneRx) || []).map(function (s) { return s.trim(); })
        );

        // Aadhaar-like: 12 digits (with or without spaces as XXXX XXXX XXXX)
        const aadhaarRx = /\b\d{4}\s\d{4}\s\d{4}\b|\b\d{12}\b/g;
        const rawAadhaar = (allText.match(aadhaarRx) || []).filter(function (m) {
          const digits = m.replace(/\s/g, '');
          // Reject if all same digit, or clearly not ID-like
          return digits.length === 12 && !/^(\d)\1+$/.test(digits);
        });
        textMatches.aadhaar = privacyUniqueMatches(rawAadhaar);

        // PAN-like: 5 uppercase alpha + 4 digits + 1 uppercase alpha
        const panRx = /\b[A-Z]{5}[0-9]{4}[A-Z]\b/g;
        textMatches.pan = privacyUniqueMatches(allText.match(panRx));
      }
    } else {
      textError = pdfjsLoadError;
    }

    /* ═══════════════════════════════════════════════════════
       SECTION 3: Interactive form fields (pdf-lib)
       Lists field names and types only — does NOT read values
       to avoid exposing filled-in data in the report.
    ═══════════════════════════════════════════════════════ */
    let formFields = [];
    let formError  = null;

    if (pdfLibDoc) {
      try {
        const form   = pdfLibDoc.getForm();
        const fields = form.getFields();
        formFields = fields.map(function (field) {
          const typeName = (field.constructor && field.constructor.name) ? field.constructor.name : 'Field';
          return {
            name: field.getName ? (field.getName() || '(unnamed)') : '(unnamed)',
            type: typeName.replace(/^PDF/, '')
          };
        });
      } catch (e) {
        formError = e.message || 'Error reading form fields';
      }
    } else {
      formError = pdfLibLoadError;
    }

    /* ═══════════════════════════════════════════════════════
       SECTION 4: Annotations (pdf.js)
       Reads non-Widget annotations per page.
       Widget annotations are form fields (already counted above).
    ═══════════════════════════════════════════════════════ */
    let annotations = [];
    let annotError  = null;

    if (pdfjsDoc) {
      try {
        for (let i = 1; i <= pageCount; i++) {
          let annots = [];
          try {
            const page = await pdfjsDoc.getPage(i);
            annots = await page.getAnnotations();
          } catch (e) { continue; }

          annots.forEach(function (a) {
            // Skip Widget (form field) annotations — already handled in Section 3
            if (!a.subtype || a.subtype === 'Widget') return;
            const content = a.contents || a.alternativeText || a.title || '';
            annotations.push({
              page: i,
              subtype: a.subtype,
              contents: content.substring(0, 120)
            });
          });
        }
      } catch (e) {
        annotError = e.message || 'Error reading annotations';
      }
    } else {
      annotError = pdfjsLoadError;
    }

    /* ═══════════════════════════════════════════════════════
       SECTION 5: Embedded attachments (pdf.js)
    ═══════════════════════════════════════════════════════ */
    let attachments = [];
    let attachError = null;

    if (pdfjsDoc) {
      try {
        const atts = await pdfjsDoc.getAttachments();
        if (atts && typeof atts === 'object') {
          attachments = Object.keys(atts).map(function (name) {
            const att = atts[name];
            return {
              name: name,
              size: att && att.content ? att.content.length : null
            };
          });
        }
      } catch (e) {
        attachError = e.message || 'Error reading attachments';
      }
    } else {
      attachError = pdfjsLoadError;
    }

    // Store scan results in toolState for the cleanup step
    toolState.privacyScanResults = {
      metadata, metadataError,
      textMatches, textError, isImagePdf, pageCount,
      formFields, formError,
      annotations, annotError,
      attachments, attachError,
      pdfLibLoadError, pdfjsLoadError
    };

    // Render the privacy report
    renderPrivacyReport(resultDiv, toolState.privacyScanResults);

  } catch (error) {
    console.error('Privacy Check error:', error);
    resultDiv.innerHTML = '';
    showError(
      resultDiv,
      error.message || 'Something went wrong during scanning. Please try another file.'
    );
    document.getElementById('privacyScanBtn').disabled = false;
  }
}

/* ─── Utility: deduplicate pattern matches ───────────────── */
function privacyUniqueMatches(arr) {
  if (!arr) return [];
  return Array.from(new Set(arr.map(function (s) { return s.trim(); })));
}

/* ─── Report renderer ────────────────────────────────────── */
function renderPrivacyReport(container, results) {
  const accent = toolState.config ? toolState.config.accent : '#1565C0';
  const {
    metadata, metadataError,
    textMatches, textError, isImagePdf, pageCount,
    formFields, formError,
    annotations, annotError,
    attachments, attachError,
    pdfLibLoadError
  } = results;

  // Compute finding counts
  const metaValues       = metadataError ? [] : Object.values(metadata).filter(function (v) { return v && String(v).trim(); });
  const metadataFindings = metaValues.length;
  const textTotal        = textMatches.emails.length + textMatches.phones.length +
                           textMatches.aadhaar.length + textMatches.pan.length;
  const totalFindings    = metadataFindings + textTotal + formFields.length +
                           annotations.length + attachments.length;

  // Choose overall status
  let overallStatus;
  if (totalFindings === 0 && isImagePdf) {
    overallStatus = 'image-only';
  } else if (totalFindings === 0) {
    overallStatus = 'no-findings';
  } else if (totalFindings <= 3) {
    overallStatus = 'minor-findings';
  } else {
    overallStatus = 'review-recommended';
  }

  const statusMap = {
    'review-recommended': { icon: '⚠️', label: 'Review Recommended',   color: '#C62828', bg: '#FFF5F5' },
    'minor-findings':     { icon: '⚠️', label: 'Items to Review',       color: '#E65100', bg: '#FFF8F0' },
    'image-only':         { icon: 'ℹ️', label: 'Scan May Be Incomplete', color: '#1565C0', bg: '#E3F2FD' },
    'no-findings':        { icon: '✅', label: 'No Obvious Findings',    color: '#2E7D32', bg: '#F0FFF0' }
  };
  const status = statusMap[overallStatus];

  const metaLabel  = metadataError  ? '?' : metadataFindings;
  const textLabel  = textError      ? '?' : textTotal;
  const formLabel  = formError      ? '?' : formFields.length;
  const annotLabel = annotError     ? '?' : annotations.length;
  const attLabel   = attachError    ? '?' : attachments.length;

  container.innerHTML = `
    <div class="privacy-report" id="privacyReport">

      <!-- Summary banner -->
      <div class="privacy-summary" style="background:${status.bg};border-color:${status.color}30;">
        <div class="privacy-summary-status">
          <span class="privacy-status-icon">${status.icon}</span>
          <div>
            <div class="privacy-status-label" style="color:${status.color};">${status.label}</div>
            <div class="privacy-status-hint">
              This tool reports potential findings only. Please review each item and verify before sharing your PDF.
              It does not guarantee a document is fully safe to share.
            </div>
          </div>
        </div>
        <div class="privacy-summary-stats">
          ${privStatBlock('Metadata', metaLabel, metadataFindings > 0 && !metadataError)}
          ${privStatBlock('Text patterns', textLabel, textTotal > 0 && !textError)}
          ${privStatBlock('Form fields', formLabel, formFields.length > 0 && !formError)}
          ${privStatBlock('Annotations', annotLabel, annotations.length > 0 && !annotError)}
          ${privStatBlock('Attachments', attLabel, attachments.length > 0 && !attachError)}
        </div>
      </div>

      ${isImagePdf ? `
        <div class="privacy-warning-banner">
          ⚠️ <strong>Scan may be incomplete:</strong>
          This PDF contains scanned pages or image-only content.
          Text within images cannot be inspected without OCR, which is not available in this tool.
          Review the original carefully for sensitive information in images.
        </div>` : ''}

      <!-- Detail sections -->
      <div class="privacy-sections">
        ${renderPrivMetadataSection(metadata, metadataError)}
        ${renderPrivTextSection(textMatches, textError, isImagePdf)}
        ${renderPrivFormSection(formFields, formError)}
        ${renderPrivAnnotSection(annotations, annotError)}
        ${renderPrivAttachSection(attachments, attachError)}
      </div>

      <!-- Cleanup -->
      ${renderPrivCleanupSection(results, accent)}

      <!-- Legal disclaimer -->
      <div class="privacy-disclaimer">
        <strong>Important:</strong> This tool checks for common metadata fields and text patterns.
        It does not inspect content inside images, custom data structures, hidden layers, or
        encrypted streams. It does not guarantee that a PDF contains no sensitive information.
        Always verify findings manually before sharing. No file data is uploaded or stored.
      </div>

      <button class="btn-start-again" onclick="openTool('privacy-check')"
        style="display:block;margin:16px auto 0;">
        ↺ Scan Another PDF
      </button>
    </div>`;
}

/* ─── Stat block helper ──────────────────────────────────── */
function privStatBlock(label, value, hasFindings) {
  const color = (value === '?') ? '#888' : (hasFindings ? '#C62828' : '#2E7D32');
  return `<div class="privacy-stat-block">
    <div class="privacy-stat-value" style="color:${color};">${value}</div>
    <div class="privacy-stat-label">${label}</div>
  </div>`;
}

/* ─── Section: Document Metadata ────────────────────────── */
function renderPrivMetadataSection(metadata, error) {
  if (error) {
    return privSectionCard('Document Metadata', 'ℹ️', 'Author, title, dates, software used',
      `<p class="privacy-section-note error">Could not read metadata: ${escapeHtml(error)}</p>`,
      false, false);
  }

  const fieldDefs = [
    { key: 'title',        label: 'Title',                   personal: true  },
    { key: 'author',       label: 'Author',                  personal: true  },
    { key: 'subject',      label: 'Subject',                 personal: true  },
    { key: 'keywords',     label: 'Keywords',                personal: true  },
    { key: 'creator',      label: 'Creator (application)',   personal: false },
    { key: 'producer',     label: 'Producer (PDF engine)',   personal: false },
    { key: 'creationDate', label: 'Creation Date',           personal: false },
    { key: 'modDate',      label: 'Last Modified',           personal: false },
  ];

  const present = fieldDefs.filter(function (f) {
    return metadata[f.key] && String(metadata[f.key]).trim();
  });

  if (present.length === 0) {
    return privSectionCard('Document Metadata', '✅', 'Author, title, dates, software used',
      '<p class="privacy-section-note ok">No metadata found in this PDF.</p>',
      false, false);
  }

  const personalCount = present.filter(function (f) { return f.personal; }).length;
  const hasPersonal   = personalCount > 0;
  const note          = hasPersonal
    ? `<p class="privacy-section-note warning">${personalCount} personal metadata field(s) detected. Review before sharing.</p>`
    : `<p class="privacy-section-note ok">Metadata present, but does not appear to contain obvious personal information.</p>`;

  const rows = present.map(function (f) {
    const val = String(metadata[f.key]);
    const valueHtml = f.personal
      ? `<span class="privacy-masked" data-value="${escapeHtml(val)}" data-reveal="false">` +
        `<span class="priv-mask-text">••••••••</span>` +
        `<button class="privacy-reveal-btn" onclick="privToggleReveal(this)" title="Reveal value">👁</button>` +
        `</span>`
      : `<span class="privacy-plain">${escapeHtml(val)}</span>`;
    return `<div class="privacy-row${f.personal ? ' privacy-row-sensitive' : ''}">
      <span class="privacy-row-label">${f.label}</span>
      <span class="privacy-row-value">${valueHtml}</span>
    </div>`;
  }).join('');

  return privSectionCard('Document Metadata', hasPersonal ? '⚠️' : 'ℹ️', 'Author, title, dates, software used',
    note + `<div class="privacy-rows">${rows}</div>`,
    hasPersonal, false);
}

/* ─── Section: Text Patterns ─────────────────────────────── */
function renderPrivTextSection(textMatches, error, isImagePdf) {
  if (error) {
    return privSectionCard('Text Content Patterns', 'ℹ️', 'Emails, phone numbers, ID patterns',
      `<p class="privacy-section-note error">Could not extract text: ${escapeHtml(error)}</p>`,
      false, false);
  }
  if (isImagePdf) {
    return privSectionCard('Text Content Patterns', 'ℹ️', 'Emails, phone numbers, ID patterns',
      '<p class="privacy-section-note warning">This PDF contains scanned or image-only pages. Text extraction is not available without OCR.</p>',
      false, false);
  }

  const total = textMatches.emails.length + textMatches.phones.length +
                textMatches.aadhaar.length + textMatches.pan.length;

  if (total === 0) {
    return privSectionCard('Text Content Patterns', '✅', 'Emails, phone numbers, ID patterns',
      '<p class="privacy-section-note ok">No common sensitive text patterns detected in extractable text.</p>',
      false, false);
  }

  let body = `<p class="privacy-section-note warning">${total} potential pattern(s) detected. ` +
    `These are text patterns that resemble sensitive data — please review each one.</p>`;

  if (textMatches.emails.length > 0) {
    body += privMatchGroup('Email Addresses', textMatches.emails, true);
  }
  if (textMatches.phones.length > 0) {
    body += privMatchGroup('Phone Numbers', textMatches.phones, true);
  }
  if (textMatches.aadhaar.length > 0) {
    body += privMatchGroup(
      'Possible Aadhaar-like Numbers (12-digit)',
      textMatches.aadhaar, true
    );
  }
  if (textMatches.pan.length > 0) {
    body += privMatchGroup('Possible PAN-like Patterns (5L+4D+1L)', textMatches.pan, true);
  }

  return privSectionCard('Text Content Patterns', '⚠️', 'Emails, phone numbers, ID patterns',
    body, true, false);
}

function privMatchGroup(label, matches, masked) {
  const items = matches.map(function (v) {
    if (!masked) {
      return `<span class="privacy-match-tag">${escapeHtml(v)}</span>`;
    }
    return `<span class="privacy-masked" data-value="${escapeHtml(v)}" data-reveal="false">` +
      `<span class="priv-mask-text">••••••</span>` +
      `<button class="privacy-reveal-btn" onclick="privToggleReveal(this)" title="Reveal">👁</button>` +
      `</span>`;
  }).join('');
  return `<div class="privacy-match-group">
    <div class="privacy-match-label">${label} (${matches.length})</div>
    <div class="privacy-match-items">${items}</div>
  </div>`;
}

/* ─── Section: Form Fields ───────────────────────────────── */
function renderPrivFormSection(formFields, error) {
  if (error) {
    return privSectionCard('Interactive Form Fields', 'ℹ️', 'Fields that may store filled-in data',
      `<p class="privacy-section-note error">Could not inspect form fields: ${escapeHtml(error)}</p>`,
      false, false);
  }
  if (formFields.length === 0) {
    return privSectionCard('Interactive Form Fields', '✅', 'Fields that may store filled-in data',
      '<p class="privacy-section-note ok">No interactive form fields detected.</p>',
      false, false);
  }

  const rows = formFields.map(function (f) {
    return `<div class="privacy-row">
      <span class="privacy-row-label">${escapeHtml(f.name)}</span>
      <span class="privacy-row-type">${escapeHtml(f.type)}</span>
    </div>`;
  }).join('');

  return privSectionCard('Interactive Form Fields', '⚠️', 'Fields that may store filled-in data',
    `<p class="privacy-section-note warning">${formFields.length} form field(s) detected. ` +
    `These may contain filled-in personal data.</p>` +
    `<div class="privacy-rows">${rows}</div>`,
    true, false);
}

/* ─── Section: Annotations ───────────────────────────────── */
function renderPrivAnnotSection(annotations, error) {
  if (error) {
    return privSectionCard('Annotations & Comments', 'ℹ️', 'Sticky notes, comments, highlights',
      `<p class="privacy-section-note error">Could not inspect annotations: ${escapeHtml(error)}</p>`,
      false, false);
  }
  if (annotations.length === 0) {
    return privSectionCard('Annotations & Comments', '✅', 'Sticky notes, comments, highlights',
      '<p class="privacy-section-note ok">No annotations or comments detected.</p>',
      false, false);
  }

  const rows = annotations.map(function (a) {
    const preview = a.contents
      ? (a.contents.substring(0, 80) + (a.contents.length > 80 ? '…' : ''))
      : '(no text content)';
    return `<div class="privacy-row">
      <span class="privacy-row-label">Page ${a.page} · ${escapeHtml(a.subtype)}</span>
      <span class="privacy-row-value privacy-plain">${escapeHtml(preview)}</span>
    </div>`;
  }).join('');

  return privSectionCard('Annotations & Comments', '⚠️', 'Sticky notes, comments, highlights',
    `<p class="privacy-section-note warning">${annotations.length} annotation(s) found. ` +
    `Review notes and comments for sensitive content.</p>` +
    `<div class="privacy-rows">${rows}</div>`,
    true, false);
}

/* ─── Section: Attachments ───────────────────────────────── */
function renderPrivAttachSection(attachments, error) {
  if (error) {
    return privSectionCard('Embedded Files', 'ℹ️', 'Files attached inside the PDF',
      `<p class="privacy-section-note error">Could not inspect attachments: ${escapeHtml(error)}</p>`,
      false, false);
  }
  if (attachments.length === 0) {
    return privSectionCard('Embedded Files', '✅', 'Files attached inside the PDF',
      '<p class="privacy-section-note ok">No embedded files detected.</p>',
      false, false);
  }

  const rows = attachments.map(function (a) {
    const sizeStr = a.size !== null ? formatFileSize(a.size) : 'unknown size';
    return `<div class="privacy-row">
      <span class="privacy-row-label">${escapeHtml(a.name)}</span>
      <span class="privacy-row-type">${sizeStr}</span>
    </div>`;
  }).join('');

  return privSectionCard('Embedded Files', '⚠️', 'Files attached inside the PDF',
    `<p class="privacy-section-note warning">${attachments.length} embedded file(s) found. ` +
    `Verify whether these should be removed before sharing.</p>` +
    `<div class="privacy-rows">${rows}</div>`,
    true, false);
}

/* ─── Shared section card template ──────────────────────── */
function privSectionCard(title, icon, subtitle, bodyHtml, hasFindings) {
  const borderColor = hasFindings ? '#FFCDD2' : 'var(--border-color)';
  return `<div class="privacy-section-card" style="border-color:${borderColor};">
    <div class="privacy-section-header">
      <span class="privacy-section-icon">${icon}</span>
      <div>
        <div class="privacy-section-title">${title}</div>
        <div class="privacy-section-subtitle">${subtitle}</div>
      </div>
    </div>
    <div class="privacy-section-body">${bodyHtml}</div>
  </div>`;
}

/* ─── Cleanup section ────────────────────────────────────── */
function renderPrivCleanupSection(results, accent) {
  const { pdfLibLoadError, formFields, formError, annotations, annotError, metadata, metadataError } = results;

  if (pdfLibLoadError) {
    return `<div class="privacy-cleanup">
      <h3 class="privacy-cleanup-title">🧹 Safe Cleanup</h3>
      <p class="privacy-section-note error" style="margin:0;">
        Cleanup is not available because the PDF could not be opened with the editing library.
      </p>
    </div>`;
  }

  const hasMetadata   = !metadataError && Object.values(metadata).some(function (v) { return v && String(v).trim(); });
  const hasFormFields = !formError && formFields.length > 0;
  const hasAnnotations = !annotError && annotations.length > 0;

  if (!hasMetadata && !hasFormFields && !hasAnnotations) {
    return `<div class="privacy-cleanup">
      <h3 class="privacy-cleanup-title">🧹 Safe Cleanup</h3>
      <p class="privacy-section-note ok" style="margin:0;">
        No cleanup actions available — nothing removable was detected.
      </p>
    </div>`;
  }

  const metaOpt = hasMetadata ? `
    <label class="privacy-cleanup-option">
      <input type="checkbox" id="privCleanMeta" checked />
      <div>
        <strong>Clear document metadata</strong>
        <span>Removes title, author, subject, keywords, creator, and producer fields from the PDF Info dictionary.</span>
      </div>
    </label>` : '';

  const formOpt = hasFormFields ? `
    <label class="privacy-cleanup-option">
      <input type="checkbox" id="privCleanForm" />
      <div>
        <strong>Remove form fields (${formFields.length})</strong>
        <span>Removes all interactive form fields. The visual appearance of the page may change where fields were placed.</span>
      </div>
    </label>` : '';

  const annotOpt = hasAnnotations ? `
    <label class="privacy-cleanup-option">
      <input type="checkbox" id="privCleanAnnot" />
      <div>
        <strong>Remove annotations &amp; comments (${annotations.length})</strong>
        <span>Removes sticky notes, comments, and other detected annotations from all pages.</span>
      </div>
    </label>` : '';

  return `<div class="privacy-cleanup">
    <h3 class="privacy-cleanup-title">🧹 Safe Cleanup</h3>
    <p style="font-size:13px;color:var(--text-secondary);margin-bottom:14px;">
      Select what to remove and download a cleaned copy. Your original file is not modified.
    </p>
    <div class="privacy-cleanup-options">
      ${metaOpt}
      ${formOpt}
      ${annotOpt}
    </div>
    <div class="privacy-cleanup-note">
      ⚠️ <strong>About redaction:</strong>
      This tool can remove metadata, form fields, and annotations — but it cannot permanently
      redact visible text from PDF page content. Removing metadata does not erase text printed
      on the page. If your document contains sensitive text in the body, you must edit or
      recreate the source file to remove it.
    </div>
    <div id="privCleanupResult" style="margin-top:12px;"></div>
    <button class="btn-process" id="privCleanBtn" onclick="processPrivacyCleanup()"
      style="background:${accent};margin-top:12px;">
      Download Cleaned PDF
    </button>
  </div>`;
}

/* ─── Reveal/hide toggle for masked values ───────────────── */
function privToggleReveal(btn) {
  const span     = btn.parentElement; // .privacy-masked
  const maskText = span.querySelector('.priv-mask-text');
  if (!maskText) return;
  const revealed = span.dataset.reveal === 'true';
  if (revealed) {
    span.dataset.reveal = 'false';
    maskText.textContent = maskText.dataset.maskedAs || '••••••••';
    btn.title       = 'Reveal';
    btn.textContent = '👁';
  } else {
    span.dataset.reveal = 'true';
    // Store the mask placeholder so we can restore it
    if (!maskText.dataset.maskedAs) {
      maskText.dataset.maskedAs = maskText.textContent;
    }
    maskText.textContent = span.dataset.value || '(value)';
    btn.title       = 'Hide';
    btn.textContent = '🙈';
  }
}

/* ─── Cleanup processor ──────────────────────────────────── */
async function processPrivacyCleanup() {
  const cleanupResultDiv = document.getElementById('privCleanupResult');
  const cleanBtn         = document.getElementById('privCleanBtn');

  const doMeta  = !!(document.getElementById('privCleanMeta')  && document.getElementById('privCleanMeta').checked);
  const doForm  = !!(document.getElementById('privCleanForm')  && document.getElementById('privCleanForm').checked);
  const doAnnot = !!(document.getElementById('privCleanAnnot') && document.getElementById('privCleanAnnot').checked);

  if (!doMeta && !doForm && !doAnnot) {
    alert('Please select at least one cleanup action before downloading.');
    return;
  }

  if (cleanBtn) cleanBtn.disabled = true;
  if (cleanupResultDiv) cleanupResultDiv.innerHTML = createLoadingHTML('Creating cleaned PDF…');

  try {
    const PDFLib = await loadPdfLib();
    const { PDFDocument } = PDFLib;

    // Always load from the original buffer — never mutate what was scanned
    const freshBuffer = toolState.privacyArrayBuffer.slice(0);
    const doc = await PDFDocument.load(freshBuffer, { ignoreEncryption: true });

    const actionsLog = [];

    /* ── Action 1: Clear metadata ── */
    if (doMeta) {
      try {
        doc.setTitle('');
        doc.setAuthor('');
        doc.setSubject('');
        doc.setKeywords([]);
        doc.setCreator('');
        doc.setProducer('');
        // Set dates to epoch to avoid leaking modification timestamp
        // (pdf-lib will still write a new ModificationDate on save — this is expected)
        actionsLog.push('✅ Document metadata cleared (title, author, subject, keywords, creator, producer)');
      } catch (e) {
        actionsLog.push('⚠️ Metadata: could not fully clear — ' + (e.message || 'unknown error'));
      }
    }

    /* ── Action 2: Remove form fields ── */
    if (doForm) {
      let removed = 0;
      let failed  = 0;
      try {
        const form   = doc.getForm();
        const fields = form.getFields();
        // Iterate in reverse to avoid index shifting
        for (let i = fields.length - 1; i >= 0; i--) {
          try {
            form.removeField(fields[i]);
            removed++;
          } catch (e) {
            failed++;
          }
        }
        actionsLog.push(
          '✅ Form fields: ' + removed + ' removed' +
          (failed > 0 ? ' (' + failed + ' could not be removed)' : '')
        );
      } catch (e) {
        actionsLog.push('⚠️ Form fields: could not remove — ' + (e.message || 'unknown error'));
      }
    }

    /* ── Action 3: Remove annotations from pages ── */
    if (doAnnot) {
      let removedAnnot = 0;
      let failedAnnot  = 0;
      try {
        const pages = doc.getPages();
        for (let pi = 0; pi < pages.length; pi++) {
          const page     = pages[pi];
          const pageNode = page.node;
          try {
            // pdf-lib exposes page.node.Annots() which returns the PDFArray of annotation refs
            const annotsArr = pageNode.Annots();
            if (!annotsArr) continue;

            // Get the size (number of annotations on this page)
            const size = (typeof annotsArr.size === 'function') ? annotsArr.size() : 0;
            if (size === 0) continue;

            // Collect refs first, then remove (removing while iterating changes indices)
            const refs = [];
            for (let ai = 0; ai < size; ai++) {
              try { refs.push(annotsArr.get(ai)); } catch (e2) { /* skip */ }
            }
            // Remove each annotation using the page node's removeAnnot method
            for (let ri = 0; ri < refs.length; ri++) {
              try {
                pageNode.removeAnnot(refs[ri]);
                removedAnnot++;
              } catch (e3) {
                failedAnnot++;
              }
            }
          } catch (e4) {
            // This page's annotations could not be accessed — skip it
            failedAnnot++;
          }
        }
        actionsLog.push(
          '✅ Annotations: ' + removedAnnot + ' removed from pages' +
          (failedAnnot > 0 ? ' (' + failedAnnot + ' could not be removed)' : '')
        );
      } catch (e) {
        actionsLog.push('⚠️ Annotations: could not remove — ' + (e.message || 'unknown error'));
      }
    }

    // Save the cleaned document
    const pdfBytes = await doc.save({ useObjectStreams: true });
    const blob     = new Blob([pdfBytes], { type: 'application/pdf' });
    processedBlob  = blob;

    const baseName = getBaseName(toolState.privacyScanFile.name);
    const filename = baseName + '-cleaned.pdf';
    const accent   = toolState.config ? toolState.config.accent : '#1565C0';

    if (cleanupResultDiv) {
      cleanupResultDiv.innerHTML = `
        <div class="result-area" style="margin-top:0;padding:20px;">
          <div class="result-success-icon" style="font-size:28px;margin-bottom:8px;">✅</div>
          <h3 style="font-size:16px;font-weight:700;color:var(--text-primary);margin-bottom:10px;">
            Cleaned PDF Ready
          </h3>
          <ul style="font-size:13px;color:var(--text-secondary);text-align:left;
            margin:0 auto 16px;padding-left:20px;max-width:420px;line-height:1.7;">
            ${actionsLog.map(function (a) { return '<li>' + escapeHtml(a) + '</li>'; }).join('')}
          </ul>
          <p style="font-size:12px;color:var(--text-secondary);margin-bottom:16px;">
            Original file size: ${formatFileSize(toolState.privacyScanFile.size)} →
            Cleaned file size: ${formatFileSize(blob.size)}
          </p>
          <button class="btn-download" onclick="handleDownload('${escapeHtml(filename)}')"
            style="background:${accent};max-width:280px;">
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor"
              stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round">
              <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/>
              <polyline points="7 10 12 15 17 10"/>
              <line x1="12" y1="15" x2="12" y2="3"/>
            </svg>
            Download ${escapeHtml(filename)}
          </button>
        </div>`;
    }

  } catch (error) {
    console.error('Privacy cleanup error:', error);
    if (cleanupResultDiv) {
      cleanupResultDiv.innerHTML = '';
      showError(
        cleanupResultDiv,
        'Cleanup failed: ' + (error.message || 'Unknown error. Please try again.')
      );
    }
  } finally {
    if (cleanBtn) cleanBtn.disabled = false;
  }
}


/* ============================================================
   FEATURE 1: BATCH PROCESSING (IMAGES & PDF)
   ============================================================ */

/* ------------------------------------------------------------
   TOOL: BATCH IMAGES
   ------------------------------------------------------------ */

function renderBatchImages(container) {
  // Reset temporary state
  toolState.batchImagesFiles = [];
  toolState.batchImagesResults = [];
  toolState.batchImagesIsProcessing = false;
  toolState.batchImagesCancelRequested = false;
  toolState.batchImagesOperation = 'compress';

  container.innerHTML = `
    <div class="batch-container">
      <!-- Operation Selection Card -->
      <div class="batch-card">
        <h2 class="batch-section-title">1. Choose Batch Operation</h2>
        <div class="batch-ops-group" role="radiogroup" aria-label="Batch Operation">
          <button type="button" class="batch-op-btn active" id="batchImgOpCompress" onclick="setBatchImagesOp('compress')">
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="3" y="3" width="18" height="18" rx="2"/><path d="M8 12h8M12 8v8"/></svg>
            Compress Images
          </button>
          <button type="button" class="batch-op-btn" id="batchImgOpResize" onclick="setBatchImagesOp('resize')">
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4"/><polyline points="7 10 3 14 7 18"/><polyline points="14 7 18 3 22 7"/></svg>
            Resize Dimensions
          </button>
          <button type="button" class="batch-op-btn" id="batchImgOpConvert" onclick="setBatchImagesOp('convert')">
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><polyline points="16 3 21 3 21 8"/><line x1="4" y1="20" x2="21" y2="3"/><polyline points="21 16 21 21 16 21"/><line x1="15" y1="15" x2="21" y2="21"/></svg>
            Convert Format
          </button>
        </div>

        <!-- Compress Settings -->
        <div id="batchImgCompressSettings" class="batch-settings-panel">
          <div class="option-group" style="margin-bottom:0;">
            <label class="option-label" for="batchImgQuality">
              Compression Quality: <strong id="batchImgQualityVal">80%</strong>
            </label>
            <input type="range" id="batchImgQuality" min="10" max="100" value="80" class="range-slider"
              oninput="document.getElementById('batchImgQualityVal').textContent = this.value + '%'" />
            <div style="display:flex;justify-content:space-between;font-size:12px;color:var(--text-secondary);margin-top:4px;">
              <span>High compression (smaller file)</span>
              <span>Balanced (80%)</span>
              <span>Best visual quality</span>
            </div>
          </div>
        </div>

        <!-- Resize Settings -->
        <div id="batchImgResizeSettings" class="batch-settings-panel" style="display:none;">
          <div style="display:grid;grid-template-columns:repeat(auto-fit, minmax(200px, 1fr));gap:16px;">
            <div class="option-group">
              <label class="option-label" for="batchImgResizeMode">Resize Mode</label>
              <select id="batchImgResizeMode" class="option-input" onchange="toggleBatchImgResizeInputs()">
                <option value="percent">Percentage Scale</option>
                <option value="maxDimensions">Max Dimension Limit</option>
              </select>
            </div>
            <div class="option-group" id="batchImgPercentGroup">
              <label class="option-label" for="batchImgPercent">Scale Percentage</label>
              <select id="batchImgPercent" class="option-input">
                <option value="75">75% of original size</option>
                <option value="50" selected>50% of original size</option>
                <option value="25">25% of original size</option>
              </select>
            </div>
            <div class="option-group" id="batchImgDimGroup" style="display:none;">
              <label class="option-label" for="batchImgMaxDim">Max Width / Height (px)</label>
              <input type="number" id="batchImgMaxDim" class="option-input" value="1200" min="50" max="8000" placeholder="1200" />
            </div>
          </div>
        </div>

        <!-- Convert Settings -->
        <div id="batchImgConvertSettings" class="batch-settings-panel" style="display:none;">
          <div class="option-group" style="margin-bottom:0;">
            <label class="option-label" for="batchImgTargetFormat">Target Image Format</label>
            <select id="batchImgTargetFormat" class="option-input">
              <option value="image/jpeg">JPG / JPEG</option>
              <option value="image/png">PNG</option>
              <option value="image/webp" selected>WebP (Recommended)</option>
            </select>
          </div>
        </div>
      </div>

      <!-- Upload Drop Zone -->
      <div class="tool-upload" id="batchImagesDrop" role="button" tabindex="0" aria-label="Drop multiple image files or click to browse">
        <div class="tool-upload-icon">🖼️</div>
        <div class="tool-upload-text">Drop multiple image files here</div>
        <div class="tool-upload-hint">or click to browse — JPG, PNG, WebP supported</div>
        <input type="file" id="batchImagesInput" accept=".jpg,.jpeg,.png,.webp,image/*" multiple style="display:none;" />
      </div>

      <!-- Selected File List & Controls -->
      <div id="batchImagesListWrap" class="batch-card" style="display:none;">
        <div class="batch-files-header">
          <span class="batch-files-count" id="batchImagesCount">0 images selected</span>
          <div class="batch-header-actions">
            <button type="button" class="btn-batch-download" id="batchImgAddMoreBtn" onclick="document.getElementById('batchImagesMoreInput').click()">
              + Add More Files
            </button>
            <button type="button" class="btn-batch-download" id="batchImgClearBtn" onclick="batchImagesClearAll()" style="color:#C62828;">
              Clear All
            </button>
            <input type="file" id="batchImagesMoreInput" accept=".jpg,.jpeg,.png,.webp,image/*" multiple style="display:none;" />
          </div>
        </div>

        <div class="batch-file-list" id="batchImagesFileList"></div>

        <!-- Progress Box -->
        <div id="batchImagesProgressBox" class="batch-progress-box" style="display:none;">
          <div class="batch-progress-header">
            <span id="batchImagesProgressText">Preparing...</span>
            <span id="batchImagesProgressPercent">0%</span>
          </div>
          <div class="batch-progress-track">
            <div class="batch-progress-bar" id="batchImagesProgressBar"></div>
          </div>
        </div>

        <!-- Action Buttons -->
        <div style="display:flex;gap:12px;margin-top:20px;flex-wrap:wrap;">
          <button type="button" class="btn-process" id="batchImagesProcessBtn" onclick="processBatchImages()">
            ⚡ Process All Files
          </button>
          <button type="button" class="btn-batch-download" id="batchImagesCancelBtn" onclick="cancelBatchImages()" style="display:none;color:#C62828;border-color:#FFCDD2;">
            Cancel Processing
          </button>
        </div>
      </div>

      <!-- Results Area -->
      <div id="batchImagesResultsWrap" class="batch-results-wrap" style="display:none;">
        <div class="batch-results-header">
          <div>
            <h2 class="batch-results-title">Batch Processing Complete</h2>
            <p style="font-size:13px;color:var(--text-secondary);margin-top:2px;" id="batchImagesSummaryStats"></p>
          </div>
          <button type="button" class="btn-download-all-zip" id="batchImagesZipBtn" onclick="downloadBatchImagesZip()">
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><polyline points="7 10 12 15 17 10"/><line x1="12" y1="15" x2="12" y2="3"/></svg>
            Download All as ZIP
          </button>
        </div>
        <div class="batch-results-list" id="batchImagesResultsList"></div>
      </div>
    </div>
  `;

  setupBatchImagesListeners();
}

function setBatchImagesOp(op) {
  toolState.batchImagesOperation = op;
  ['batchImgOpCompress', 'batchImgOpResize', 'batchImgOpConvert'].forEach(id => {
    const el = document.getElementById(id);
    if (el) el.classList.remove('active');
  });

  const compressPanel = document.getElementById('batchImgCompressSettings');
  const resizePanel = document.getElementById('batchImgResizeSettings');
  const convertPanel = document.getElementById('batchImgConvertSettings');

  if (compressPanel) compressPanel.style.display = op === 'compress' ? 'block' : 'none';
  if (resizePanel) resizePanel.style.display = op === 'resize' ? 'block' : 'none';
  if (convertPanel) convertPanel.style.display = op === 'convert' ? 'block' : 'none';

  if (op === 'compress') document.getElementById('batchImgOpCompress').classList.add('active');
  if (op === 'resize') document.getElementById('batchImgOpResize').classList.add('active');
  if (op === 'convert') document.getElementById('batchImgOpConvert').classList.add('active');
}

function toggleBatchImgResizeInputs() {
  const mode = document.getElementById('batchImgResizeMode').value;
  const pGroup = document.getElementById('batchImgPercentGroup');
  const dGroup = document.getElementById('batchImgDimGroup');
  if (pGroup) pGroup.style.display = mode === 'percent' ? 'block' : 'none';
  if (dGroup) dGroup.style.display = mode === 'maxDimensions' ? 'block' : 'none';
}

function setupBatchImagesListeners() {
  const dropZone = document.getElementById('batchImagesDrop');
  const input = document.getElementById('batchImagesInput');
  const moreInput = document.getElementById('batchImagesMoreInput');

  if (dropZone && input) {
    dropZone.addEventListener('click', () => input.click());
    dropZone.addEventListener('keydown', (e) => {
      if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); input.click(); }
    });

    input.addEventListener('change', function () {
      const files = validateBatchImages(Array.from(this.files));
      if (files.length > 0) addBatchImagesFiles(files);
      this.value = '';
    });

    dropZone.addEventListener('dragenter', (e) => { e.preventDefault(); dropZone.classList.add('drag-over'); });
    dropZone.addEventListener('dragover', (e) => { e.preventDefault(); });
    dropZone.addEventListener('dragleave', (e) => {
      if (!dropZone.contains(e.relatedTarget)) dropZone.classList.remove('drag-over');
    });
    dropZone.addEventListener('drop', (e) => {
      e.preventDefault();
      dropZone.classList.remove('drag-over');
      const files = validateBatchImages(Array.from(e.dataTransfer.files));
      if (files.length > 0) addBatchImagesFiles(files);
    });
  }

  if (moreInput) {
    moreInput.addEventListener('change', function () {
      const files = validateBatchImages(Array.from(this.files));
      if (files.length > 0) addBatchImagesFiles(files);
      this.value = '';
    });
  }
}

function validateBatchImages(files) {
  const valid = [];
  for (const file of files) {
    if (isImage(file)) {
      valid.push(file);
    } else {
      alert('"' + file.name + '" is not a supported image file (JPG, PNG, WebP).');
    }
  }
  return valid;
}

function addBatchImagesFiles(newFiles) {
  newFiles.forEach(file => {
    toolState.batchImagesFiles.push({
      id: Math.random().toString(36).substring(2, 9),
      file: file,
      status: 'pending',
      errorMsg: null,
      outputBlob: null,
      outputName: null,
      outputSize: null
    });
  });

  renderBatchImagesFileList();
}

function removeBatchImageFile(index) {
  if (toolState.batchImagesIsProcessing) return;
  toolState.batchImagesFiles.splice(index, 1);
  renderBatchImagesFileList();
}

function batchImagesClearAll() {
  if (toolState.batchImagesIsProcessing) return;
  toolState.batchImagesFiles = [];
  toolState.batchImagesResults = [];
  renderBatchImagesFileList();
  const resultsWrap = document.getElementById('batchImagesResultsWrap');
  if (resultsWrap) resultsWrap.style.display = 'none';
}

function renderBatchImagesFileList() {
  const wrap = document.getElementById('batchImagesListWrap');
  const countEl = document.getElementById('batchImagesCount');
  const list = document.getElementById('batchImagesFileList');
  const processBtn = document.getElementById('batchImagesProcessBtn');
  const files = toolState.batchImagesFiles || [];

  if (!wrap || !list) return;

  if (files.length === 0) {
    wrap.style.display = 'none';
    if (processBtn) processBtn.disabled = true;
    return;
  }

  wrap.style.display = 'block';
  countEl.textContent = files.length + ' image' + (files.length !== 1 ? 's' : '') + ' selected';
  if (processBtn) processBtn.disabled = toolState.batchImagesIsProcessing;

  list.innerHTML = '';
  files.forEach((item, idx) => {
    const ext = getExtension(item.file.name);
    const div = document.createElement('div');
    div.className = 'batch-file-item';
    div.id = 'batch-img-row-' + item.id;

    let statusHtml = '<span class="batch-file-status pending">Queued</span>';
    if (item.status === 'processing') {
      statusHtml = '<span class="batch-file-status processing">Processing...</span>';
    } else if (item.status === 'done') {
      const saved = item.file.size > item.outputSize
        ? ' (' + Math.round((1 - item.outputSize / item.file.size) * 100) + '% saved)'
        : '';
      statusHtml = '<span class="batch-file-status done">✓ Done' + saved + '</span>';
    } else if (item.status === 'error') {
      statusHtml = '<span class="batch-file-status error">Failed</span>';
    }

    div.innerHTML = `
      <span class="batch-file-order">${idx + 1}</span>
      <span class="batch-file-icon">🖼️</span>
      <div class="batch-file-details">
        <span class="batch-file-name" title="${escapeHtml(item.file.name)}">${escapeHtml(item.file.name)}</span>
        <div class="batch-file-meta">
          <span class="batch-file-format">${ext}</span>
          <span>${formatFileSize(item.file.size)}</span>
          ${item.outputSize ? '<span>&rarr; ' + formatFileSize(item.outputSize) + '</span>' : ''}
        </div>
      </div>
      ${statusHtml}
      <button type="button" class="batch-file-remove" onclick="removeBatchImageFile(${idx})"
        ${toolState.batchImagesIsProcessing ? 'disabled' : ''} title="Remove file" aria-label="Remove file">&times;</button>
    `;
    list.appendChild(div);
  });
}

function cancelBatchImages() {
  if (toolState.batchImagesIsProcessing) {
    toolState.batchImagesCancelRequested = true;
    const pText = document.getElementById('batchImagesProgressText');
    if (pText) pText.textContent = 'Cancelling remaining files...';
  }
}

async function processBatchImages() {
  const items = toolState.batchImagesFiles;
  if (!items || items.length === 0) return;

  toolState.batchImagesIsProcessing = true;
  toolState.batchImagesCancelRequested = false;
  toolState.batchImagesResults = [];

  const processBtn = document.getElementById('batchImagesProcessBtn');
  const cancelBtn = document.getElementById('batchImagesCancelBtn');
  const addMoreBtn = document.getElementById('batchImgAddMoreBtn');
  const clearBtn = document.getElementById('batchImgClearBtn');
  const progressBox = document.getElementById('batchImagesProgressBox');
  const progressBar = document.getElementById('batchImagesProgressBar');
  const progressText = document.getElementById('batchImagesProgressText');
  const progressPercent = document.getElementById('batchImagesProgressPercent');
  const resultsWrap = document.getElementById('batchImagesResultsWrap');

  if (processBtn) processBtn.disabled = true;
  if (cancelBtn) cancelBtn.style.display = 'inline-flex';
  if (addMoreBtn) addMoreBtn.disabled = true;
  if (clearBtn) clearBtn.disabled = true;
  if (progressBox) progressBox.style.display = 'block';
  if (resultsWrap) resultsWrap.style.display = 'none';

  const op = toolState.batchImagesOperation;
  const quality = (parseInt(document.getElementById('batchImgQuality').value) || 80) / 100;
  const resizeMode = document.getElementById('batchImgResizeMode').value;
  const resizePercent = parseInt(document.getElementById('batchImgPercent').value) || 50;
  const maxDim = parseInt(document.getElementById('batchImgMaxDim').value) || 1200;
  const targetFormat = document.getElementById('batchImgTargetFormat').value;

  const total = items.length;

  for (let i = 0; i < total; i++) {
    if (toolState.batchImagesCancelRequested) {
      break;
    }

    const item = items[i];
    item.status = 'processing';
    renderBatchImagesFileList();

    if (progressText) progressText.textContent = 'Processing file ' + (i + 1) + ' of ' + total + ': ' + item.file.name;
    const pct = Math.round((i / total) * 100);
    if (progressBar) progressBar.style.width = pct + '%';
    if (progressPercent) progressPercent.textContent = pct + '%';

    await new Promise(r => setTimeout(r, 25));

    try {
      const dataUrl = await readFileAsDataURL(item.file);
      const img = new Image();
      await new Promise((res, rej) => {
        img.onload = res;
        img.onerror = () => rej(new Error('Corrupted or unsupported image file.'));
        img.src = dataUrl;
      });

      const canvas = document.createElement('canvas');
      let outW = img.naturalWidth;
      let outH = img.naturalHeight;
      let outMime = item.file.type || 'image/jpeg';
      let outQuality = 0.92;
      let ext = getExtension(item.file.name);

      if (op === 'compress') {
        outQuality = quality;
        if (ext === 'png') {
          outMime = 'image/png';
        } else {
          outMime = item.file.type || 'image/jpeg';
        }
      } else if (op === 'resize') {
        if (resizeMode === 'percent') {
          const factor = resizePercent / 100;
          outW = Math.max(1, Math.round(img.naturalWidth * factor));
          outH = Math.max(1, Math.round(img.naturalHeight * factor));
        } else {
          const scale = Math.min(1, maxDim / Math.max(img.naturalWidth, img.naturalHeight));
          outW = Math.max(1, Math.round(img.naturalWidth * scale));
          outH = Math.max(1, Math.round(img.naturalHeight * scale));
        }
      } else if (op === 'convert') {
        outMime = targetFormat;
        if (targetFormat === 'image/jpeg') ext = 'jpg';
        else if (targetFormat === 'image/png') ext = 'png';
        else if (targetFormat === 'image/webp') ext = 'webp';
      }

      canvas.width = outW;
      canvas.height = outH;
      const ctx = canvas.getContext('2d');

      if (outMime === 'image/jpeg') {
        ctx.fillStyle = '#FFFFFF';
        ctx.fillRect(0, 0, outW, outH);
      }

      ctx.drawImage(img, 0, 0, outW, outH);

      const blob = await new Promise((res, rej) => {
        canvas.toBlob(b => {
          if (b) res(b);
          else rej(new Error('Canvas conversion failed.'));
        }, outMime, outQuality);
      });

      const base = getBaseName(item.file.name);
      let newFilename = base;
      if (op === 'compress') newFilename += '-compressed.' + ext;
      else if (op === 'resize') newFilename += '-resized.' + ext;
      else if (op === 'convert') newFilename += '-converted.' + ext;
      else newFilename += '-processed.' + ext;

      item.status = 'done';
      item.outputBlob = blob;
      item.outputName = newFilename;
      item.outputSize = blob.size;

      toolState.batchImagesResults.push({
        id: item.id,
        name: newFilename,
        blob: blob,
        originalSize: item.file.size,
        outputSize: blob.size,
        success: true
      });

    } catch (err) {
      console.error('Batch image error on file ' + item.file.name, err);
      item.status = 'error';
      item.errorMsg = err.message;
      toolState.batchImagesResults.push({
        id: item.id,
        name: item.file.name,
        blob: null,
        originalSize: item.file.size,
        outputSize: 0,
        success: false,
        error: err.message
      });
    }

    renderBatchImagesFileList();
  }

  toolState.batchImagesIsProcessing = false;
  if (progressBar) progressBar.style.width = '100%';
  if (progressPercent) progressPercent.textContent = '100%';
  if (progressText) {
    progressText.textContent = toolState.batchImagesCancelRequested
      ? 'Batch cancelled by user.'
      : 'All files finished processing.';
  }

  if (processBtn) processBtn.disabled = false;
  if (cancelBtn) cancelBtn.style.display = 'none';
  if (addMoreBtn) addMoreBtn.disabled = false;
  if (clearBtn) clearBtn.disabled = false;

  renderBatchImagesResults();
}

function renderBatchImagesResults() {
  const results = toolState.batchImagesResults;
  const wrap = document.getElementById('batchImagesResultsWrap');
  const list = document.getElementById('batchImagesResultsList');
  const statsEl = document.getElementById('batchImagesSummaryStats');
  const zipBtn = document.getElementById('batchImagesZipBtn');

  if (!wrap || !list || !results || results.length === 0) return;

  const successful = results.filter(r => r.success);
  if (successful.length === 0) {
    wrap.style.display = 'none';
    return;
  }

  wrap.style.display = 'block';

  let totalOrig = 0;
  let totalOut = 0;
  successful.forEach(r => {
    totalOrig += r.originalSize;
    totalOut += r.outputSize;
  });

  const savedBytes = totalOrig - totalOut;
  const savedPercent = totalOrig > 0 ? Math.round((savedBytes / totalOrig) * 100) : 0;

  if (statsEl) {
    statsEl.textContent = `${successful.length} of ${results.length} files successfully processed · Total output: ${formatFileSize(totalOut)}` +
      (savedBytes > 0 ? ' (' + formatFileSize(savedBytes) + ' / ' + savedPercent + '% saved)' : '');
  }

  if (zipBtn) zipBtn.disabled = successful.length === 0;

  list.innerHTML = '';
  successful.forEach(res => {
    const row = document.createElement('div');
    row.className = 'batch-result-row';

    const diff = res.originalSize - res.outputSize;
    const diffPct = res.originalSize > 0 ? Math.round((diff / res.originalSize) * 100) : 0;
    const savedHtml = diff > 0
      ? '<span class="batch-result-saved">Saved ' + formatFileSize(diff) + ' (' + diffPct + '%)</span>'
      : '';

    row.innerHTML = `
      <div class="batch-result-info">
        <span class="batch-result-name" title="${escapeHtml(res.name)}">${escapeHtml(res.name)}</span>
        <div class="batch-result-sizes">
          <span>Input: ${formatFileSize(res.originalSize)}</span>
          <span>&rarr;</span>
          <span><strong>${formatFileSize(res.outputSize)}</strong></span>
          ${savedHtml}
        </div>
      </div>
      <button type="button" class="btn-batch-download" id="dl-img-${res.id}">
        <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><polyline points="7 10 12 15 17 10"/><line x1="12" y1="15" x2="12" y2="3"/></svg>
        Download
      </button>
    `;

    row.querySelector('#dl-img-' + res.id).onclick = function () {
      downloadBlob(res.blob, res.name);
    };

    list.appendChild(row);
  });
}

async function downloadBatchImagesZip() {
  const results = (toolState.batchImagesResults || []).filter(r => r.success && r.blob);
  if (results.length === 0) {
    alert('No processed files available for ZIP download.');
    return;
  }

  const zipBtn = document.getElementById('batchImagesZipBtn');
  const originalText = zipBtn ? zipBtn.innerHTML : '';
  if (zipBtn) {
    zipBtn.disabled = true;
    zipBtn.innerHTML = 'Creating ZIP...';
  }

  try {
    const JSZip = await loadJsZip();
    const zip = new JSZip();

    results.forEach(res => {
      zip.file(res.name, res.blob);
    });

    const zipBlob = await zip.generateAsync({ type: 'blob' });
    downloadBlob(zipBlob, 'alyxfiles-batch-images.zip');
  } catch (err) {
    console.error('ZIP creation error:', err);
    alert('Failed to create ZIP: ' + err.message);
  } finally {
    if (zipBtn) {
      zipBtn.disabled = false;
      zipBtn.innerHTML = originalText;
    }
  }
}

/* ------------------------------------------------------------
   TOOL: BATCH PDF
   ------------------------------------------------------------ */

function renderBatchPdf(container) {
  toolState.batchPdfFiles = [];
  toolState.batchPdfResults = [];
  toolState.batchPdfIsProcessing = false;
  toolState.batchPdfCancelRequested = false;
  toolState.batchPdfOperation = 'compress';

  container.innerHTML = `
    <div class="batch-container">
      <!-- Operation Selection Card -->
      <div class="batch-card">
        <h2 class="batch-section-title">1. Choose Batch PDF Operation</h2>
        <div class="batch-ops-group" role="radiogroup" aria-label="Batch PDF Operation">
          <button type="button" class="batch-op-btn active" id="batchPdfOpCompress" onclick="setBatchPdfOp('compress')">
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><polyline points="8 6 2 12 8 18"/><polyline points="16 6 22 12 16 18"/></svg>
            Compress PDFs
          </button>
          <button type="button" class="batch-op-btn" id="batchPdfOpImages" onclick="setBatchPdfOp('images')">
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="3" y="3" width="18" height="18" rx="2"/><circle cx="8.5" cy="8.5" r="1.5"/><polyline points="21 15 16 10 5 21"/></svg>
            PDF to Images
          </button>
        </div>

        <div id="batchPdfOpDescription" style="font-size:13.5px;color:var(--text-secondary);line-height:1.5;">
          Compress multiple PDF documents locally using client-side object optimization.
        </div>
      </div>

      <!-- Upload Drop Zone -->
      <div class="tool-upload" id="batchPdfDrop" role="button" tabindex="0" aria-label="Drop multiple PDF files or click to browse">
        <div class="tool-upload-icon">📄</div>
        <div class="tool-upload-text">Drop multiple PDFs here</div>
        <div class="tool-upload-hint">or click to browse — .pdf files supported</div>
        <input type="file" id="batchPdfInput" accept=".pdf,application/pdf" multiple style="display:none;" />
      </div>

      <!-- Selected File List & Controls -->
      <div id="batchPdfListWrap" class="batch-card" style="display:none;">
        <div class="batch-files-header">
          <span class="batch-files-count" id="batchPdfCount">0 PDFs selected</span>
          <div class="batch-header-actions">
            <button type="button" class="btn-batch-download" id="batchPdfAddMoreBtn" onclick="document.getElementById('batchPdfMoreInput').click()">
              + Add More Files
            </button>
            <button type="button" class="btn-batch-download" id="batchPdfClearBtn" onclick="batchPdfClearAll()" style="color:#C62828;">
              Clear All
            </button>
            <input type="file" id="batchPdfMoreInput" accept=".pdf,application/pdf" multiple style="display:none;" />
          </div>
        </div>

        <div class="batch-file-list" id="batchPdfFileList"></div>

        <!-- Progress Box -->
        <div id="batchPdfProgressBox" class="batch-progress-box" style="display:none;">
          <div class="batch-progress-header">
            <span id="batchPdfProgressText">Preparing...</span>
            <span id="batchPdfProgressPercent">0%</span>
          </div>
          <div class="batch-progress-track">
            <div class="batch-progress-bar" id="batchPdfProgressBar"></div>
          </div>
        </div>

        <!-- Action Buttons -->
        <div style="display:flex;gap:12px;margin-top:20px;flex-wrap:wrap;">
          <button type="button" class="btn-process" id="batchPdfProcessBtn" onclick="processBatchPdf()">
            ⚡ Process All PDFs
          </button>
          <button type="button" class="btn-batch-download" id="batchPdfCancelBtn" onclick="cancelBatchPdf()" style="display:none;color:#C62828;border-color:#FFCDD2;">
            Cancel Processing
          </button>
        </div>
      </div>

      <!-- Results Area -->
      <div id="batchPdfResultsWrap" class="batch-results-wrap" style="display:none;">
        <div class="batch-results-header">
          <div>
            <h2 class="batch-results-title">Batch PDF Processing Complete</h2>
            <p style="font-size:13px;color:var(--text-secondary);margin-top:2px;" id="batchPdfSummaryStats"></p>
          </div>
          <button type="button" class="btn-download-all-zip" id="batchPdfZipBtn" onclick="downloadBatchPdfZip()">
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><polyline points="7 10 12 15 17 10"/><line x1="12" y1="15" x2="12" y2="3"/></svg>
            Download All as ZIP
          </button>
        </div>
        <div class="batch-results-list" id="batchPdfResultsList"></div>
      </div>
    </div>
  `;

  setupBatchPdfListeners();
}

function setBatchPdfOp(op) {
  toolState.batchPdfOperation = op;
  const compBtn = document.getElementById('batchPdfOpCompress');
  const imgBtn = document.getElementById('batchPdfOpImages');
  const desc = document.getElementById('batchPdfOpDescription');

  if (compBtn) compBtn.classList.toggle('active', op === 'compress');
  if (imgBtn) imgBtn.classList.toggle('active', op === 'images');

  if (desc) {
    desc.textContent = op === 'compress'
      ? 'Compress multiple PDF documents locally using client-side object optimization.'
      : 'Convert pages of multiple PDF documents into high-quality JPG images.';
  }
}

function setupBatchPdfListeners() {
  const dropZone = document.getElementById('batchPdfDrop');
  const input = document.getElementById('batchPdfInput');
  const moreInput = document.getElementById('batchPdfMoreInput');

  if (dropZone && input) {
    dropZone.addEventListener('click', () => input.click());
    dropZone.addEventListener('keydown', (e) => {
      if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); input.click(); }
    });

    input.addEventListener('change', function () {
      const files = validateBatchPdf(Array.from(this.files));
      if (files.length > 0) addBatchPdfFiles(files);
      this.value = '';
    });

    dropZone.addEventListener('dragenter', (e) => { e.preventDefault(); dropZone.classList.add('drag-over'); });
    dropZone.addEventListener('dragover', (e) => { e.preventDefault(); });
    dropZone.addEventListener('dragleave', (e) => {
      if (!dropZone.contains(e.relatedTarget)) dropZone.classList.remove('drag-over');
    });
    dropZone.addEventListener('drop', (e) => {
      e.preventDefault();
      dropZone.classList.remove('drag-over');
      const files = validateBatchPdf(Array.from(e.dataTransfer.files));
      if (files.length > 0) addBatchPdfFiles(files);
    });
  }

  if (moreInput) {
    moreInput.addEventListener('change', function () {
      const files = validateBatchPdf(Array.from(this.files));
      if (files.length > 0) addBatchPdfFiles(files);
      this.value = '';
    });
  }
}

function validateBatchPdf(files) {
  const valid = [];
  for (const file of files) {
    if (isPdf(file)) {
      valid.push(file);
    } else {
      alert('"' + file.name + '" is not a PDF file.');
    }
  }
  return valid;
}

function addBatchPdfFiles(newFiles) {
  newFiles.forEach(file => {
    toolState.batchPdfFiles.push({
      id: Math.random().toString(36).substring(2, 9),
      file: file,
      status: 'pending',
      errorMsg: null,
      outputBlob: null,
      outputName: null,
      outputSize: null
    });
  });

  renderBatchPdfFileList();
}

function removeBatchPdfFile(index) {
  if (toolState.batchPdfIsProcessing) return;
  toolState.batchPdfFiles.splice(index, 1);
  renderBatchPdfFileList();
}

function batchPdfClearAll() {
  if (toolState.batchPdfIsProcessing) return;
  toolState.batchPdfFiles = [];
  toolState.batchPdfResults = [];
  renderBatchPdfFileList();
  const resultsWrap = document.getElementById('batchPdfResultsWrap');
  if (resultsWrap) resultsWrap.style.display = 'none';
}

function renderBatchPdfFileList() {
  const wrap = document.getElementById('batchPdfListWrap');
  const countEl = document.getElementById('batchPdfCount');
  const list = document.getElementById('batchPdfFileList');
  const processBtn = document.getElementById('batchPdfProcessBtn');
  const files = toolState.batchPdfFiles || [];

  if (!wrap || !list) return;

  if (files.length === 0) {
    wrap.style.display = 'none';
    if (processBtn) processBtn.disabled = true;
    return;
  }

  wrap.style.display = 'block';
  countEl.textContent = files.length + ' PDF' + (files.length !== 1 ? 's' : '') + ' selected';
  if (processBtn) processBtn.disabled = toolState.batchPdfIsProcessing;

  list.innerHTML = '';
  files.forEach((item, idx) => {
    const div = document.createElement('div');
    div.className = 'batch-file-item';
    div.id = 'batch-pdf-row-' + item.id;

    let statusHtml = '<span class="batch-file-status pending">Queued</span>';
    if (item.status === 'processing') {
      statusHtml = '<span class="batch-file-status processing">Processing...</span>';
    } else if (item.status === 'done') {
      const saved = item.file.size > item.outputSize
        ? ' (' + Math.round((1 - item.outputSize / item.file.size) * 100) + '% saved)'
        : '';
      statusHtml = '<span class="batch-file-status done">✓ Done' + saved + '</span>';
    } else if (item.status === 'error') {
      statusHtml = '<span class="batch-file-status error">Failed</span>';
    }

    div.innerHTML = `
      <span class="batch-file-order">${idx + 1}</span>
      <span class="batch-file-icon">📄</span>
      <div class="batch-file-details">
        <span class="batch-file-name" title="${escapeHtml(item.file.name)}">${escapeHtml(item.file.name)}</span>
        <div class="batch-file-meta">
          <span class="batch-file-format">PDF</span>
          <span>${formatFileSize(item.file.size)}</span>
          ${item.outputSize ? '<span>&rarr; ' + formatFileSize(item.outputSize) + '</span>' : ''}
        </div>
      </div>
      ${statusHtml}
      <button type="button" class="batch-file-remove" onclick="removeBatchPdfFile(${idx})"
        ${toolState.batchPdfIsProcessing ? 'disabled' : ''} title="Remove file" aria-label="Remove file">&times;</button>
    `;
    list.appendChild(div);
  });
}

function cancelBatchPdf() {
  if (toolState.batchPdfIsProcessing) {
    toolState.batchPdfCancelRequested = true;
    const pText = document.getElementById('batchPdfProgressText');
    if (pText) pText.textContent = 'Cancelling remaining PDFs...';
  }
}

async function processBatchPdf() {
  const items = toolState.batchPdfFiles;
  if (!items || items.length === 0) return;

  toolState.batchPdfIsProcessing = true;
  toolState.batchPdfCancelRequested = false;
  toolState.batchPdfResults = [];

  const processBtn = document.getElementById('batchPdfProcessBtn');
  const cancelBtn = document.getElementById('batchPdfCancelBtn');
  const addMoreBtn = document.getElementById('batchPdfAddMoreBtn');
  const clearBtn = document.getElementById('batchPdfClearBtn');
  const progressBox = document.getElementById('batchPdfProgressBox');
  const progressBar = document.getElementById('batchPdfProgressBar');
  const progressText = document.getElementById('batchPdfProgressText');
  const progressPercent = document.getElementById('batchPdfProgressPercent');
  const resultsWrap = document.getElementById('batchPdfResultsWrap');

  if (processBtn) processBtn.disabled = true;
  if (cancelBtn) cancelBtn.style.display = 'inline-flex';
  if (addMoreBtn) addMoreBtn.disabled = true;
  if (clearBtn) clearBtn.disabled = true;
  if (progressBox) progressBox.style.display = 'block';
  if (resultsWrap) resultsWrap.style.display = 'none';

  const op = toolState.batchPdfOperation;
  const total = items.length;

  for (let i = 0; i < total; i++) {
    if (toolState.batchPdfCancelRequested) {
      break;
    }

    const item = items[i];
    item.status = 'processing';
    renderBatchPdfFileList();

    if (progressText) progressText.textContent = 'Processing PDF ' + (i + 1) + ' of ' + total + ': ' + item.file.name;
    const pct = Math.round((i / total) * 100);
    if (progressBar) progressBar.style.width = pct + '%';
    if (progressPercent) progressPercent.textContent = pct + '%';

    await new Promise(r => setTimeout(r, 25));

    try {
      if (op === 'compress') {
        const PDFLib = await loadPdfLib();
        const arrayBuffer = await readFileAsArrayBuffer(item.file);
        const doc = await PDFLib.PDFDocument.load(arrayBuffer, { ignoreEncryption: true });

        // Save with object streams to optimize size
        const pdfBytes = await doc.save({ useObjectStreams: true });
        const blob = new Blob([pdfBytes], { type: 'application/pdf' });
        const newFilename = getBaseName(item.file.name) + '-compressed.pdf';

        item.status = 'done';
        item.outputBlob = blob;
        item.outputName = newFilename;
        item.outputSize = blob.size;

        toolState.batchPdfResults.push({
          id: item.id,
          name: newFilename,
          blob: blob,
          originalSize: item.file.size,
          outputSize: blob.size,
          success: true
        });

      } else if (op === 'images') {
        const pdfjsLib = await loadPdfJs();
        const arrayBuffer = await readFileAsArrayBuffer(item.file);
        const pdfDoc = await pdfjsLib.getDocument({ data: arrayBuffer }).promise;

        // Render page 1
        const canvas = await renderPdfPageToCanvas(pdfDoc, 0, 1.5);
        const blob = await new Promise(r => canvas.toBlob(r, 'image/jpeg', 0.9));
        const newFilename = getBaseName(item.file.name) + '-page1.jpg';

        item.status = 'done';
        item.outputBlob = blob;
        item.outputName = newFilename;
        item.outputSize = blob.size;

        toolState.batchPdfResults.push({
          id: item.id,
          name: newFilename,
          blob: blob,
          originalSize: item.file.size,
          outputSize: blob.size,
          success: true
        });
      }

    } catch (err) {
      console.error('Batch PDF error on ' + item.file.name, err);
      item.status = 'error';
      item.errorMsg = err.message;
      toolState.batchPdfResults.push({
        id: item.id,
        name: item.file.name,
        blob: null,
        originalSize: item.file.size,
        outputSize: 0,
        success: false,
        error: err.message
      });
    }

    renderBatchPdfFileList();
  }

  toolState.batchPdfIsProcessing = false;
  if (progressBar) progressBar.style.width = '100%';
  if (progressPercent) progressPercent.textContent = '100%';
  if (progressText) {
    progressText.textContent = toolState.batchPdfCancelRequested
      ? 'Batch cancelled by user.'
      : 'All PDFs finished processing.';
  }

  if (processBtn) processBtn.disabled = false;
  if (cancelBtn) cancelBtn.style.display = 'none';
  if (addMoreBtn) addMoreBtn.disabled = false;
  if (clearBtn) clearBtn.disabled = false;

  renderBatchPdfResults();
}

function renderBatchPdfResults() {
  const results = toolState.batchPdfResults;
  const wrap = document.getElementById('batchPdfResultsWrap');
  const list = document.getElementById('batchPdfResultsList');
  const statsEl = document.getElementById('batchPdfSummaryStats');
  const zipBtn = document.getElementById('batchPdfZipBtn');

  if (!wrap || !list || !results || results.length === 0) return;

  const successful = results.filter(r => r.success);
  if (successful.length === 0) {
    wrap.style.display = 'none';
    return;
  }

  wrap.style.display = 'block';

  let totalOrig = 0;
  let totalOut = 0;
  successful.forEach(r => {
    totalOrig += r.originalSize;
    totalOut += r.outputSize;
  });

  const savedBytes = totalOrig - totalOut;
  const savedPercent = totalOrig > 0 ? Math.round((savedBytes / totalOrig) * 100) : 0;

  if (statsEl) {
    statsEl.textContent = `${successful.length} of ${results.length} PDFs successfully processed · Total output: ${formatFileSize(totalOut)}` +
      (savedBytes > 0 ? ' (' + formatFileSize(savedBytes) + ' / ' + savedPercent + '% saved)' : '');
  }

  if (zipBtn) zipBtn.disabled = successful.length === 0;

  list.innerHTML = '';
  successful.forEach(res => {
    const row = document.createElement('div');
    row.className = 'batch-result-row';

    const diff = res.originalSize - res.outputSize;
    const diffPct = res.originalSize > 0 ? Math.round((diff / res.originalSize) * 100) : 0;
    const savedHtml = diff > 0
      ? '<span class="batch-result-saved">Saved ' + formatFileSize(diff) + ' (' + diffPct + '%)</span>'
      : '';

    row.innerHTML = `
      <div class="batch-result-info">
        <span class="batch-result-name" title="${escapeHtml(res.name)}">${escapeHtml(res.name)}</span>
        <div class="batch-result-sizes">
          <span>Input: ${formatFileSize(res.originalSize)}</span>
          <span>&rarr;</span>
          <span><strong>${formatFileSize(res.outputSize)}</strong></span>
          ${savedHtml}
        </div>
      </div>
      <button type="button" class="btn-batch-download" id="dl-pdf-${res.id}">
        <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><polyline points="7 10 12 15 17 10"/><line x1="12" y1="15" x2="12" y2="3"/></svg>
        Download
      </button>
    `;

    row.querySelector('#dl-pdf-' + res.id).onclick = function () {
      downloadBlob(res.blob, res.name);
    };

    list.appendChild(row);
  });
}

async function downloadBatchPdfZip() {
  const results = (toolState.batchPdfResults || []).filter(r => r.success && r.blob);
  if (results.length === 0) {
    alert('No processed files available for ZIP download.');
    return;
  }

  const zipBtn = document.getElementById('batchPdfZipBtn');
  const originalText = zipBtn ? zipBtn.innerHTML : '';
  if (zipBtn) {
    zipBtn.disabled = true;
    zipBtn.innerHTML = 'Creating ZIP...';
  }

  try {
    const JSZip = await loadJsZip();
    const zip = new JSZip();

    results.forEach(res => {
      zip.file(res.name, res.blob);
    });

    const zipBlob = await zip.generateAsync({ type: 'blob' });
    downloadBlob(zipBlob, 'alyxfiles-batch-pdf.zip');
  } catch (err) {
    console.error('ZIP creation error:', err);
    alert('Failed to create ZIP: ' + err.message);
  } finally {
    if (zipBtn) {
      zipBtn.disabled = false;
      zipBtn.innerHTML = originalText;
    }
  }
}

/* ============================================================
   FEATURE 3: WORD TO PDF
   ============================================================ */

function renderWordToPdf(container) {
  toolState.wordToPdfFile = null;
  toolState.wordToPdfHtml = null;

  container.innerHTML = `
    <div class="batch-container">
      <div class="warning-banner">
        <span class="warning-banner-icon">⚠️</span>
        <div>
          <strong>Document Conversion Notice:</strong> Word to PDF conversion preserves headings, text, paragraphs, lists, and basic formatting. Complex layouts, custom fonts, advanced tables, charts, or embedded shapes may differ from the original Word view.
        </div>
      </div>

      <div class="tool-upload" id="wordToPdfDrop" role="button" tabindex="0" aria-label="Drop DOCX file or click to browse">
        <div class="tool-upload-icon">📝</div>
        <div class="tool-upload-text">Drop your Word (.docx) file here</div>
        <div class="tool-upload-hint">or click to browse — supports .docx files</div>
        <input type="file" id="wordToPdfInput" accept=".docx,application/vnd.openxmlformats-officedocument.wordprocessingml.document" style="display:none;" />
      </div>

      <div id="wordToPdfFileInfo" class="file-info-bar" style="display:none;">
        <span class="file-info-name" id="wordToPdfFileName">document.docx</span>
        <span class="file-info-size" id="wordToPdfFileSize">0 KB</span>
      </div>

      <!-- Preview Section -->
      <div id="wordToPdfPreviewCard" class="word-preview-card" style="display:none;">
        <div class="word-preview-header">
          <div>
            <h3 class="word-preview-title">Document Preview</h3>
            <p class="word-preview-hint">Extracted contents from your DOCX file</p>
          </div>
          <button type="button" class="btn-process" id="wordToPdfConvertBtn" onclick="processWordToPdf()" style="max-width:220px;padding:10px 20px;">
            Convert to PDF
          </button>
        </div>
        <div id="wordToPdfPreviewBox" class="word-preview-box"></div>
      </div>

      <div id="wordToPdfResult"></div>
    </div>
  `;

  setupWordToPdfListeners();
}

function setupWordToPdfListeners() {
  const dropZone = document.getElementById('wordToPdfDrop');
  const input = document.getElementById('wordToPdfInput');

  if (!dropZone || !input) return;

  dropZone.addEventListener('click', () => input.click());
  dropZone.addEventListener('keydown', (e) => {
    if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); input.click(); }
  });

  input.addEventListener('change', function () {
    const file = this.files[0];
    if (file) handleWordFileSelected(file);
    this.value = '';
  });

  dropZone.addEventListener('dragenter', (e) => { e.preventDefault(); dropZone.classList.add('drag-over'); });
  dropZone.addEventListener('dragover', (e) => { e.preventDefault(); });
  dropZone.addEventListener('dragleave', (e) => {
    if (!dropZone.contains(e.relatedTarget)) dropZone.classList.remove('drag-over');
  });
  dropZone.addEventListener('drop', (e) => {
    e.preventDefault();
    dropZone.classList.remove('drag-over');
    const file = e.dataTransfer.files[0];
    if (file) handleWordFileSelected(file);
  });
}

async function handleWordFileSelected(file) {
  if (!file.name.toLowerCase().endsWith('.docx')) {
    alert('Please select a valid Microsoft Word (.docx) document.');
    return;
  }

  toolState.wordToPdfFile = file;

  const fileInfo = document.getElementById('wordToPdfFileInfo');
  const fileNameEl = document.getElementById('wordToPdfFileName');
  const fileSizeEl = document.getElementById('wordToPdfFileSize');
  const previewCard = document.getElementById('wordToPdfPreviewCard');
  const previewBox = document.getElementById('wordToPdfPreviewBox');
  const resultDiv = document.getElementById('wordToPdfResult');
  const convertBtn = document.getElementById('wordToPdfConvertBtn');

  if (fileNameEl) fileNameEl.textContent = file.name;
  if (fileSizeEl) fileSizeEl.textContent = formatFileSize(file.size);
  if (fileInfo) fileInfo.style.display = 'flex';
  if (resultDiv) resultDiv.innerHTML = '';
  if (previewCard) previewCard.style.display = 'block';
  if (previewBox) previewBox.innerHTML = createLoadingHTML('Reading document preview...');
  if (convertBtn) convertBtn.disabled = true;

  try {
    const mammoth = await loadMammoth();
    const arrayBuffer = await readFileAsArrayBuffer(file);
    const result = await mammoth.convertToHtml({ arrayBuffer: arrayBuffer });

    toolState.wordToPdfHtml = result.value || '<p><em>(Empty document or no readable text)</em></p>';
    if (previewBox) {
      previewBox.innerHTML = toolState.wordToPdfHtml;
    }
    if (convertBtn) convertBtn.disabled = false;
  } catch (err) {
    console.error('Mammoth extraction error:', err);
    if (previewBox) {
      previewBox.innerHTML = '<p style="color:#C62828;">Could not preview document: ' + escapeHtml(err.message) + '</p>';
    }
    if (convertBtn) convertBtn.disabled = false;
  }
}

async function processWordToPdf() {
  const file = toolState.wordToPdfFile;
  if (!file) return;

  const resultDiv = document.getElementById('wordToPdfResult');
  const convertBtn = document.getElementById('wordToPdfConvertBtn');

  if (resultDiv) resultDiv.innerHTML = createLoadingHTML('Rendering document to PDF...');
  if (convertBtn) convertBtn.disabled = true;

  try {
    const [jsPDFLib, html2canvasLib] = await Promise.all([loadJsPdf(), loadHtml2Canvas()]);

    let html = toolState.wordToPdfHtml;
    if (!html) {
      const mammoth = await loadMammoth();
      const arrayBuffer = await readFileAsArrayBuffer(file);
      const res = await mammoth.convertToHtml({ arrayBuffer: arrayBuffer });
      html = res.value || '<p>Document</p>';
    }

    // Create an isolated off-screen rendering element with standard document styling
    const renderDiv = document.createElement('div');
    renderDiv.style.cssText = 'position:absolute;left:-9999px;top:0;width:794px;padding:48px 56px;background:#ffffff;color:#1D1D1F;font-family:-apple-system,BlinkMacSystemFont,"Segoe UI",Roboto,sans-serif;font-size:14px;line-height:1.65;';
    renderDiv.innerHTML = html;
    document.body.appendChild(renderDiv);

    // Apply clean formatting to elements inside
    renderDiv.querySelectorAll('h1').forEach(h => h.style.cssText = 'font-size:24px;font-weight:700;margin:18px 0 8px;color:#111;');
    renderDiv.querySelectorAll('h2').forEach(h => h.style.cssText = 'font-size:20px;font-weight:700;margin:16px 0 8px;color:#222;');
    renderDiv.querySelectorAll('h3').forEach(h => h.style.cssText = 'font-size:16px;font-weight:600;margin:14px 0 6px;color:#333;');
    renderDiv.querySelectorAll('p').forEach(p => p.style.cssText = 'margin:0 0 10px;');
    renderDiv.querySelectorAll('table').forEach(t => t.style.cssText = 'border-collapse:collapse;width:100%;margin:12px 0;');
    renderDiv.querySelectorAll('td, th').forEach(c => c.style.cssText = 'border:1px solid #ccc;padding:6px 10px;font-size:13px;');

    const canvas = await html2canvasLib(renderDiv, {
      scale: 1.5,
      useCORS: true,
      backgroundColor: '#ffffff',
      logging: false
    });

    document.body.removeChild(renderDiv);

    // Build PDF pages with jsPDF
    const jsPDFClass = jsPDFLib.jsPDF || jsPDFLib.default || jsPDFLib;
    const pdf = new jsPDFClass({ orientation: 'portrait', unit: 'mm', format: 'a4' });

    const pageWidth = 210;
    const pageHeight = 297;
    const margin = 12;
    const contentWidth = pageWidth - (margin * 2);
    const contentHeight = (canvas.height * contentWidth) / canvas.width;
    const pageContentHeight = pageHeight - (margin * 2);

    let currentY = 0;
    let pageNum = 0;

    while (currentY < contentHeight) {
      if (pageNum > 0) pdf.addPage();
      const remainingHeight = Math.min(pageContentHeight, contentHeight - currentY);
      const imgData = canvas.toDataURL('image/jpeg', 0.95);

      pdf.addImage(imgData, 'JPEG', margin, margin - currentY, contentWidth, contentHeight, undefined, 'FAST');
      currentY += pageContentHeight;
      pageNum++;
    }

    const pdfArrayBuffer = pdf.output('arraybuffer');
    const blob = new Blob([pdfArrayBuffer], { type: 'application/pdf' });
    processedBlob = blob;

    const outName = getBaseName(file.name) + '.pdf';
    showResultWithDownload(resultDiv, outName, {
      'Input Format': 'Word (.docx)',
      'Input Size': formatFileSize(file.size),
      'Output Size': formatFileSize(blob.size)
    });

  } catch (err) {
    console.error('Word to PDF conversion error:', err);
    resultDiv.innerHTML = '';
    showError(resultDiv, 'Conversion failed: ' + (err.message || 'Unknown error.'));
  } finally {
    if (convertBtn) convertBtn.disabled = false;
  }
}

/* ============================================================
   FEATURE 4: PDF TO WORD
   ============================================================ */

function renderPdfToWord(container) {
  toolState.pdfToWordFile = null;
  toolState.pdfToWordPages = [];

  container.innerHTML = `
    <div class="batch-container">
      <div class="warning-banner">
        <span class="warning-banner-icon">ℹ️</span>
        <div>
          <strong>Conversion Scope & Limitations:</strong> PDF to Word extracts readable text, headings, and paragraph structures into an editable Microsoft Word (.docx) document.
          <em>Note:</em> Scanned/image-only PDFs require OCR which is not supported in client-side conversion. Exact visual positioning, intricate tables, and columns cannot be mirrored identically.
        </div>
      </div>

      <div class="tool-upload" id="pdfToWordDrop" role="button" tabindex="0" aria-label="Drop PDF file or click to browse">
        <div class="tool-upload-icon">📄</div>
        <div class="tool-upload-text">Drop your PDF here</div>
        <div class="tool-upload-hint">or click to browse — text-based PDFs supported</div>
        <input type="file" id="pdfToWordInput" accept=".pdf,application/pdf" style="display:none;" />
      </div>

      <div id="pdfToWordFileInfo" class="file-info-bar" style="display:none;">
        <span class="file-info-name" id="pdfToWordFileName">document.pdf</span>
        <span class="file-info-size" id="pdfToWordFileSize">0 KB</span>
      </div>

      <!-- Preview Section -->
      <div id="pdfToWordPreviewCard" class="word-preview-card" style="display:none;">
        <div class="word-preview-header">
          <div>
            <h3 class="word-preview-title">Extracted Text Preview</h3>
            <p class="word-preview-hint" id="pdfToWordPageStats">Reading pages...</p>
          </div>
          <button type="button" class="btn-process" id="pdfToWordConvertBtn" onclick="processPdfToWord()" style="max-width:240px;padding:10px 20px;">
            Save as Word (.docx)
          </button>
        </div>
        <div id="pdfToWordPreviewBox" class="word-preview-box"></div>
      </div>

      <div id="pdfToWordResult"></div>
    </div>
  `;

  setupPdfToWordListeners();
}

function setupPdfToWordListeners() {
  const dropZone = document.getElementById('pdfToWordDrop');
  const input = document.getElementById('pdfToWordInput');

  if (!dropZone || !input) return;

  dropZone.addEventListener('click', () => input.click());
  dropZone.addEventListener('keydown', (e) => {
    if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); input.click(); }
  });

  input.addEventListener('change', function () {
    const file = this.files[0];
    if (file) handlePdfForWordSelected(file);
    this.value = '';
  });

  dropZone.addEventListener('dragenter', (e) => { e.preventDefault(); dropZone.classList.add('drag-over'); });
  dropZone.addEventListener('dragover', (e) => { e.preventDefault(); });
  dropZone.addEventListener('dragleave', (e) => {
    if (!dropZone.contains(e.relatedTarget)) dropZone.classList.remove('drag-over');
  });
  dropZone.addEventListener('drop', (e) => {
    e.preventDefault();
    dropZone.classList.remove('drag-over');
    const file = e.dataTransfer.files[0];
    if (file) handlePdfForWordSelected(file);
  });
}

async function handlePdfForWordSelected(file) {
  if (!isPdf(file)) {
    alert('Please select a valid PDF file.');
    return;
  }

  toolState.pdfToWordFile = file;
  toolState.pdfToWordPages = [];

  const fileInfo = document.getElementById('pdfToWordFileInfo');
  const fileNameEl = document.getElementById('pdfToWordFileName');
  const fileSizeEl = document.getElementById('pdfToWordFileSize');
  const previewCard = document.getElementById('pdfToWordPreviewCard');
  const previewBox = document.getElementById('pdfToWordPreviewBox');
  const pageStatsEl = document.getElementById('pdfToWordPageStats');
  const resultDiv = document.getElementById('pdfToWordResult');
  const convertBtn = document.getElementById('pdfToWordConvertBtn');

  if (fileNameEl) fileNameEl.textContent = file.name;
  if (fileSizeEl) fileSizeEl.textContent = formatFileSize(file.size);
  if (fileInfo) fileInfo.style.display = 'flex';
  if (resultDiv) resultDiv.innerHTML = '';
  if (previewCard) previewCard.style.display = 'block';
  if (previewBox) previewBox.innerHTML = createLoadingHTML('Extracting text from PDF pages...');
  if (convertBtn) convertBtn.disabled = true;

  try {
    const pdfjsLib = await loadPdfJs();
    const arrayBuffer = await readFileAsArrayBuffer(file);
    const pdfDoc = await pdfjsLib.getDocument({ data: arrayBuffer }).promise;
    const pageCount = pdfDoc.numPages;

    const pages = [];
    let totalTextChars = 0;

    for (let i = 1; i <= pageCount; i++) {
      const page = await pdfDoc.getPage(i);
      const textContent = await page.getTextContent();
      const pageStrings = textContent.items.map(item => item.str);
      const fullText = pageStrings.join(' ').replace(/\s+/g, ' ').trim();
      totalTextChars += fullText.length;

      pages.push({
        pageNum: i,
        text: fullText
      });
    }

    toolState.pdfToWordPages = pages;

    if (totalTextChars < 20) {
      if (previewBox) {
        previewBox.innerHTML = `
          <div class="warning-banner" style="margin-bottom:0;">
            <span class="warning-banner-icon">⚠️</span>
            <div>
              <strong>No Readable Text Detected (Scanned PDF):</strong> This document appears to be an image-only or scanned PDF. Text cannot be converted to Word without Optical Character Recognition (OCR), which is not currently available in-browser.
            </div>
          </div>
        `;
      }
      if (pageStatsEl) pageStatsEl.textContent = pageCount + ' page(s) analyzed · 0 readable characters';
      if (convertBtn) convertBtn.disabled = true;
      return;
    }

    if (pageStatsEl) {
      pageStatsEl.textContent = pageCount + ' page(s) analyzed · ' + totalTextChars + ' readable characters extracted';
    }

    if (previewBox) {
      let previewHtml = '';
      pages.forEach(p => {
        previewHtml += `
          <div class="pdf-page-block">
            <div class="pdf-page-label">Page ${p.pageNum}</div>
            <p>${escapeHtml(p.text || '(Empty page)')}</p>
          </div>
        `;
      });
      previewBox.innerHTML = previewHtml;
    }

    if (convertBtn) convertBtn.disabled = false;

  } catch (err) {
    console.error('PDF text extraction error:', err);
    if (previewBox) {
      previewBox.innerHTML = '<p style="color:#C62828;">Could not read PDF: ' + escapeHtml(err.message) + '</p>';
    }
  }
}

async function processPdfToWord() {
  const file = toolState.pdfToWordFile;
  const pages = toolState.pdfToWordPages;
  if (!file || !pages || pages.length === 0) return;

  const resultDiv = document.getElementById('pdfToWordResult');
  const convertBtn = document.getElementById('pdfToWordConvertBtn');

  if (resultDiv) resultDiv.innerHTML = createLoadingHTML('Generating Word (.docx) document...');
  if (convertBtn) convertBtn.disabled = true;

  try {
    const docxLib = await loadDocx();
    const { Document, Packer, Paragraph, TextRun, HeadingLevel, PageBreak } = docxLib;

    const children = [];

    // Header Title
    children.push(new Paragraph({
      text: getBaseName(file.name),
      heading: HeadingLevel.HEADING_1
    }));

    children.push(new Paragraph({
      children: [
        new TextRun({
          text: 'Converted from PDF by alyxfiles — ' + new Date().toLocaleDateString(),
          italics: true,
          color: '6E6E73',
          size: 18
        })
      ]
    }));

    children.push(new Paragraph({ text: '' }));

    pages.forEach((page, pIdx) => {
      // Page Subheading
      children.push(new Paragraph({
        text: 'Page ' + page.pageNum,
        heading: HeadingLevel.HEADING_2
      }));

      const raw = page.text || '';
      // Split into paragraphs if multiple sentences or large spaces exist
      const paragraphs = raw.split(/\.\s+/).filter(p => p.trim().length > 0);

      if (paragraphs.length <= 1) {
        children.push(new Paragraph({
          children: [new TextRun({ text: raw })]
        }));
      } else {
        paragraphs.forEach((pText, idx) => {
          const suffix = (idx < paragraphs.length - 1) ? '.' : '';
          children.push(new Paragraph({
            children: [new TextRun({ text: pText.trim() + suffix })]
          }));
        });
      }

      // Add page break between pages
      if (pIdx < pages.length - 1) {
        children.push(new Paragraph({
          children: [new PageBreak()]
        }));
      }
    });

    const doc = new Document({
      sections: [{ children: children }]
    });

    const blob = await Packer.toBlob(doc);
    processedBlob = blob;

    const outName = getBaseName(file.name) + '-converted.docx';
    showResultWithDownload(resultDiv, outName, {
      'Pages Extracted': pages.length,
      'Input PDF Size': formatFileSize(file.size),
      'Output Word Size': formatFileSize(blob.size)
    });

  } catch (err) {
    console.error('PDF to Word generation error:', err);
    resultDiv.innerHTML = '';
    showError(resultDiv, 'Could not create Word document: ' + (err.message || 'Unknown error.'));
  } finally {
    if (convertBtn) convertBtn.disabled = false;
  }
}


/* ============================================================
   EXIF METADATA CLEANER
   ============================================================ */

let exifCleanerLibPromise = null;
function loadExifCleanerLib() {
  if (window.ExifMetadataCleaner) return Promise.resolve(window.ExifMetadataCleaner);
  if (!exifCleanerLibPromise) {
    exifCleanerLibPromise = new Promise(function (resolve, reject) {
      const s = document.createElement('script');
      s.src = './lib/exif-metadata-cleaner.js';
      s.onload = function () {
        if (window.ExifMetadataCleaner) resolve(window.ExifMetadataCleaner);
        else reject(new Error('EXIF Metadata Cleaner library failed to initialize.'));
      };
      s.onerror = function () {
        exifCleanerLibPromise = null;
        reject(new Error('Could not load ./lib/exif-metadata-cleaner.js'));
      };
      document.head.appendChild(s);
    });
  }
  return exifCleanerLibPromise;
}

function renderExifCleaner(container) {
  const accent = toolState.config.accent;
  container.innerHTML = `
    <div class="exif-privacy-banner" role="note">
      <strong>🔒 Privacy Guarantee:</strong> Your image is processed locally in your browser. It is not uploaded to an alyxfiles server for processing.
      <div class="exif-privacy-subnote">
        Metadata removal cannot guarantee that every possible tracking or identifying mechanism has been removed from every image or file format. Selective lossless editing is supported for JPEG, PNG, and WebP without re-encoding image pixel data.
      </div>
    </div>

    <div class="tool-upload" id="exifDrop" tabindex="0" role="button" aria-label="Upload image for metadata inspection">
      <span class="upload-label">🛡️ Select or Drop an Image</span>
      <p>Drag &amp; drop a JPEG, PNG, or WebP image here</p>
      <button type="button" class="exif-btn-sm" id="exifBrowseBtn" style="margin-top:10px;">Browse Image</button>
      <input type="file" id="exifInput" accept=".jpg,.jpeg,.png,.webp,image/jpeg,image/png,image/webp" />
    </div>

    <div id="exifFileInfo" style="display:none;"></div>
    <div id="exifScanActions" style="display:none; margin-bottom:16px;">
      <button type="button" class="btn-process" id="exifScanBtn" onclick="scanExifMetadata()" style="background:${accent};">
        Scan Metadata
      </button>
    </div>

    <div id="exifProvenanceSection" style="display:none;"></div>
    <div id="exifMetadataSection" style="display:none;"></div>
    <div id="exifSummarySection" style="display:none;"></div>
    <div id="exifProcessActions" style="display:none;">
      <button type="button" class="btn-process" id="exifRemoveBtn" disabled onclick="processExifRemoval()" style="background:${accent};">
        Remove Selected Metadata
      </button>
    </div>
    <div id="exifResult"></div>
  `;

  toolState.exifSelectedIds = new Set();
  toolState.exifRevealedIds = new Set();
  toolState.exifExpandedCats = new Set();
  toolState.objectUrls = toolState.objectUrls || [];

  const browseBtn = document.getElementById('exifBrowseBtn');
  if (browseBtn) {
    browseBtn.addEventListener('click', function (e) {
      e.stopPropagation();
      const inp = document.getElementById('exifInput');
      if (inp) inp.click();
    });
  }

  setupToolDropzone('exifDrop', 'exifInput', 'image', false, async function (files) {
    await handleExifFileSelected(files[0]);
  });
}

async function handleExifFileSelected(file) {
  const fileInfoEl = document.getElementById('exifFileInfo');
  const scanActionsEl = document.getElementById('exifScanActions');
  const provEl = document.getElementById('exifProvenanceSection');
  if (provEl) {
    provEl.style.display = 'none';
    provEl.innerHTML = '';
  }
  const metaSectionEl = document.getElementById('exifMetadataSection');
  const summaryEl = document.getElementById('exifSummarySection');
  const processActionsEl = document.getElementById('exifProcessActions');
  const resultEl = document.getElementById('exifResult');

  metaSectionEl.style.display = 'none';
  metaSectionEl.innerHTML = '';
  summaryEl.style.display = 'none';
  summaryEl.innerHTML = '';
  processActionsEl.style.display = 'none';
  resultEl.innerHTML = '';
  processedBlob = null;

  toolState.exifFile = file;
  toolState.exifScan = null;
  toolState.exifSelectedIds = new Set();
  toolState.exifRevealedIds = new Set();
  toolState.exifExpandedCats = new Set();

  try {
    const buffer = await readFileAsArrayBuffer(file);
    toolState.exifBuffer = buffer;

    const previewUrl = URL.createObjectURL(file);
    toolState.objectUrls.push(previewUrl);

    // Measure natural image dimensions in browser
    const dims = await new Promise(function (resolve, reject) {
      const img = new Image();
      img.onload = function () { resolve({ w: img.naturalWidth, h: img.naturalHeight }); };
      img.onerror = function () { reject(new Error('Could not decode image preview. The file may be malformed or unsupported.')); };
      img.src = previewUrl;
    });
    toolState.exifDimensions = dims;

    const extLabel = (file.type || file.name.split('.').pop() || 'Image').replace('image/', '').toUpperCase();

    fileInfoEl.innerHTML = `
      <div class="exif-file-card">
        <img src="${previewUrl}" alt="Selected image preview" class="exif-file-thumb" />
        <div class="exif-file-meta">
          <div class="exif-file-name">${escapeHtml(file.name)}</div>
          <div class="exif-file-specs">
            <span class="exif-spec-pill">Dimensions: ${dims.w} × ${dims.h} px</span>
            <span class="exif-spec-pill">Size: ${formatFileSize(file.size)}</span>
            <span class="exif-spec-pill">Format: ${escapeHtml(extLabel)}</span>
          </div>
        </div>
      </div>
    `;
    fileInfoEl.style.display = 'block';
    scanActionsEl.style.display = 'block';
  } catch (err) {
    fileInfoEl.style.display = 'none';
    scanActionsEl.style.display = 'none';
    showError(resultEl, err.message || 'Could not load image.');
  }
}

async function scanExifMetadata() {
  if (!toolState.exifBuffer || !toolState.exifFile) return;
  const metaSectionEl = document.getElementById('exifMetadataSection');
  const resultEl = document.getElementById('exifResult');
  resultEl.innerHTML = '';

  try {
    const cleaner = await loadExifCleanerLib();
    const scan = cleaner.inspectMetadata(toolState.exifBuffer);
    toolState.exifScan = scan;
    toolState.exifSelectedIds = new Set();
    toolState.exifRevealedIds = new Set();
    // Expand first category by default if present
    toolState.exifExpandedCats = new Set(scan.categories.length > 0 ? [scan.categories[0].id] : []);

    renderExifProvenanceSection();
    renderExifMetadataList();
  } catch (err) {
    const provEl = document.getElementById('exifProvenanceSection');
    if (provEl) provEl.style.display = 'none';
    metaSectionEl.style.display = 'none';
    document.getElementById('exifSummarySection').style.display = 'none';
    document.getElementById('exifProcessActions').style.display = 'none';
    showError(resultEl, err.message || 'Failed to scan metadata.');
  }
}

function renderExifMetadataList() {
  const scan = toolState.exifScan;
  const provEl = document.getElementById('exifProvenanceSection');
  if (provEl) {
    provEl.style.display = 'none';
    provEl.innerHTML = '';
  }
  const metaSectionEl = document.getElementById('exifMetadataSection');
  const summaryEl = document.getElementById('exifSummarySection');
  const processActionsEl = document.getElementById('exifProcessActions');

  if (!scan) return;

  if (scan.fields.length === 0) {
    metaSectionEl.innerHTML = `
      <div class="exif-verify-card verified-ok">
        <strong>✅ No removable metadata detected</strong>
        <p style="margin:6px 0 0;font-size:13px;color:var(--text-secondary);">
          This ${scan.format.toUpperCase()} image does not contain any detected EXIF, GPS, XMP, IPTC, or comment metadata.
        </p>
      </div>
    `;
    metaSectionEl.style.display = 'block';
    summaryEl.style.display = 'none';
    processActionsEl.style.display = 'none';
    return;
  }

  let html = `
    <div class="exif-toolbar">
      <div class="exif-toolbar-actions">
        <button type="button" class="exif-btn-sm" onclick="exifSelectAll()">Select All</button>
        <button type="button" class="exif-btn-sm" onclick="exifDeselectAll()">Deselect All</button>
        <button type="button" class="exif-btn-sm" onclick="exifClearSelection()">Clear Selection</button>
      </div>
      <div class="exif-selection-count" id="exifSelectionCount"></div>
    </div>
    <div class="exif-categories-list">
  `;

  for (const cat of scan.categories) {
    const isExpanded = toolState.exifExpandedCats.has(cat.id);
    const removableInCat = cat.fields.filter(function (f) { return f.removable; });
    const selectedInCat = removableInCat.filter(function (f) { return toolState.exifSelectedIds.has(f.id); }).length;
    const allSelected = selectedInCat === removableInCat.length && removableInCat.length > 0;
    const someSelected = selectedInCat > 0 && selectedInCat < removableInCat.length;

    html += `
      <div class="exif-cat-card ${selectedInCat > 0 ? 'has-selected' : ''}">
        <div class="exif-cat-header" onclick="toggleExifCategory('${cat.id}', event)">
          <div class="exif-cat-left">
            <input type="checkbox" class="exif-cat-checkbox"
              data-cat="${cat.id}"
              ${allSelected ? 'checked' : ''}
              ${removableInCat.length === 0 ? 'disabled title="Protected provenance metadata cannot be removed"' : ''}
              aria-label="Select all fields in ${escapeHtml(cat.label)}"
              onclick="event.stopPropagation(); toggleExifCategorySelect('${cat.id}', this.checked);" />
            <span>${cat.icon}</span>
            <span class="exif-cat-title">${escapeHtml(cat.label)}</span>
            <span class="exif-cat-badge">${selectedInCat}/${cat.fields.length} selected</span>
          </div>
          <button type="button" class="exif-cat-toggle" aria-expanded="${isExpanded}">
            ${isExpanded ? 'Hide ▲' : 'Inspect ▼'}
          </button>
        </div>
    `;

    if (isExpanded) {
      html += '<div class="exif-fields-list">';
      for (const field of cat.fields) {
        const checked = toolState.exifSelectedIds.has(field.id);
        const revealed = toolState.exifRevealedIds.has(field.id);
        const isMasked = field.sensitive && !revealed;
        const displayVal = isMasked ? '••••••••••••' : field.value;
        const safeId = encodeURIComponent(field.id);

        html += `
          <div class="exif-field-row">
            <label class="exif-field-label">
              <input type="checkbox" class="exif-field-checkbox"
                ${checked ? 'checked' : ''}
                ${!field.removable ? 'disabled title="Provenance and AI-origin declarations are preserved for transparency"' : ''}
                onchange="toggleExifField('${safeId}', this.checked)" />
              <span>
                <span class="exif-field-name">${escapeHtml(field.name)}</span>
                <span class="exif-field-source">(${escapeHtml(field.source)})</span>
                ${field.provenanceProtected ? '<span class="exif-protected-tag">Provenance Preserved</span>' : ''}
              </span>
            </label>
            <div class="exif-field-value-wrap">
              <span class="exif-field-value ${isMasked ? 'masked' : ''}">${escapeHtml(displayVal)}</span>
              ${field.sensitive ? `
                <button type="button" class="exif-reveal-btn" onclick="toggleExifReveal('${safeId}')">
                  ${revealed ? 'Hide' : 'Reveal'}
                </button>
              ` : ''}
            </div>
          </div>
        `;
      }
      html += '</div>';
    }

    html += '</div>';

    // Handle indeterminate checkbox state after DOM insert
    if (someSelected) {
      setTimeout(function () {
        const cb = document.querySelector(`.exif-cat-checkbox[data-cat="${cat.id}"]`);
        if (cb) cb.indeterminate = true;
      }, 0);
    }
  }

  html += '</div>';
  metaSectionEl.innerHTML = html;
  metaSectionEl.style.display = 'block';
  processActionsEl.style.display = 'block';
  updateExifSelectionSummary();
}

function toggleExifCategory(catId, event) {
  if (event && event.target && event.target.tagName === 'INPUT') return;
  if (toolState.exifExpandedCats.has(catId)) toolState.exifExpandedCats.delete(catId);
  else toolState.exifExpandedCats.add(catId);
  renderExifMetadataList();
}

function toggleExifCategorySelect(catId, checked) {
  if (!toolState.exifScan) return;
  const cat = toolState.exifScan.categories.find(function (c) { return c.id === catId; });
  if (!cat) return;
  for (const f of cat.fields) {
    if (!f.removable) continue;
    if (checked) toolState.exifSelectedIds.add(f.id);
    else toolState.exifSelectedIds.delete(f.id);
  }
  renderExifMetadataList();
}

function toggleExifField(encodedId, checked) {
  const id = decodeURIComponent(encodedId);
  if (checked) toolState.exifSelectedIds.add(id);
  else toolState.exifSelectedIds.delete(id);
  renderExifMetadataList();
}

function toggleExifReveal(encodedId) {
  const id = decodeURIComponent(encodedId);
  if (toolState.exifRevealedIds.has(id)) toolState.exifRevealedIds.delete(id);
  else toolState.exifRevealedIds.add(id);
  renderExifMetadataList();
}

function exifSelectAll() {
  if (!toolState.exifScan) return;
  for (const f of toolState.exifScan.fields) {
    if (f.removable) toolState.exifSelectedIds.add(f.id);
  }
  renderExifMetadataList();
}

function exifDeselectAll() {
  toolState.exifSelectedIds.clear();
  renderExifMetadataList();
}

function exifClearSelection() {
  toolState.exifSelectedIds.clear();
  renderExifMetadataList();
}

function updateExifSelectionSummary() {
  const scan = toolState.exifScan;
  const file = toolState.exifFile;
  const countEl = document.getElementById('exifSelectionCount');
  const summaryEl = document.getElementById('exifSummarySection');
  const removeBtn = document.getElementById('exifRemoveBtn');
  if (!scan || !file) return;

  const selectedCount = toolState.exifSelectedIds.size;
  const selectedCats = scan.categories.filter(function (c) {
    return c.fields.some(function (f) { return toolState.exifSelectedIds.has(f.id); });
  });

  if (countEl) {
    countEl.textContent = `${selectedCount} field(s) across ${selectedCats.length} categor${selectedCats.length === 1 ? 'y' : 'ies'} selected`;
  }
  if (removeBtn) {
    removeBtn.disabled = selectedCount === 0;
  }

  if (selectedCount === 0) {
    summaryEl.style.display = 'none';
    summaryEl.innerHTML = '';
    return;
  }

  const catNames = selectedCats.map(function (c) { return c.label; }).join(', ');
  summaryEl.innerHTML = `
    <div class="exif-summary-box">
      <div class="exif-summary-title">Removal Summary (Lossless Binary Edit)</div>
      <div class="exif-summary-grid">
        <div><strong>File:</strong> ${escapeHtml(file.name)}</div>
        <div><strong>Selected Categories:</strong> ${escapeHtml(catNames)}</div>
        <div><strong>Fields to Remove:</strong> ${selectedCount} of ${scan.fields.length}</div>
        <div><strong>Expected Format:</strong> ${scan.format.toUpperCase()} (Original quality preserved)</div>
      </div>
    </div>
  `;
  summaryEl.style.display = 'block';
}

async function processExifRemoval() {
  if (!toolState.exifBuffer || !toolState.exifFile || toolState.exifSelectedIds.size === 0) return;
  const resultEl = document.getElementById('exifResult');
  const removeBtn = document.getElementById('exifRemoveBtn');
  if (removeBtn) removeBtn.disabled = true;

  resultEl.innerHTML = createLoadingHTML('Removing selected metadata and verifying output...');

  try {
    const cleaner = await loadExifCleanerLib();
    const res = cleaner.removeMetadata(toolState.exifBuffer, Array.from(toolState.exifSelectedIds));
    const v = res.verification;

    if (!v.verified) {
      resultEl.innerHTML = `
        <div class="exif-verify-card verified-warn">
          <strong>⚠️ Verification Failed — Output Not Released</strong>
          <p style="margin:6px 0 0;font-size:13px;color:var(--text-secondary);">
            Post-processing verification detected an issue:
            ${v.failedToRemove.length > 0 ? `${v.failedToRemove.length} selected field(s) remained. ` : ''}
            ${v.unexpectedlyRemoved.length > 0 ? `${v.unexpectedlyRemoved.length} unselected field(s) were affected. ` : ''}
            ${!v.dimensionsUnchanged ? 'Image dimensions changed unexpectedly. ' : ''}
            ${!v.formatPreserved ? 'Image format changed unexpectedly. ' : ''}
          </p>
        </div>
      `;
      if (removeBtn) removeBtn.disabled = false;
      return;
    }

    const cleanedBlob = new Blob([res.cleanedBytes], { type: res.mimeType });
    processedBlob = cleanedBlob;

    const cleanedUrl = URL.createObjectURL(cleanedBlob);
    toolState.objectUrls.push(cleanedUrl);

    // Verify cleaned image can actually be decoded by the browser
    const decodedDims = await new Promise(function (resolve, reject) {
      const img = new Image();
      img.onload = function () { resolve({ w: img.naturalWidth, h: img.naturalHeight }); };
      img.onerror = function () { reject(new Error('Cleaned image failed browser decode verification.')); };
      img.src = cleanedUrl;
    });

    const baseName = getBaseName(toolState.exifFile.name);
    const ext = res.format === 'jpeg' ? 'jpg' : res.format;
    const outFilename = `${baseName}_cleaned.${ext}`;

    const removedListHtml = v.removedFields.map(function (f) {
      return `<li>${escapeHtml(f.name)} (${escapeHtml(f.source)})</li>`;
    }).join('');

    const preservedCount = v.preservedFields.length;

    resultEl.innerHTML = `
      <div class="result-area">
        <div class="result-success-icon">✅</div>
        <h2 class="result-title">Metadata Cleaned &amp; Verified</h2>
        <img src="${cleanedUrl}" alt="Cleaned image preview" style="max-width:100%;max-height:220px;object-fit:contain;border-radius:8px;border:1px solid var(--border-color);margin:10px auto;display:block;" />
        <div class="result-stats">
          <div class="result-stat">
            <div class="result-stat-label">Original Size</div>
            <div class="result-stat-value">${formatFileSize(toolState.exifFile.size)}</div>
          </div>
          <div class="result-stat">
            <div class="result-stat-label">Cleaned Size</div>
            <div class="result-stat-value saved">${formatFileSize(cleanedBlob.size)}</div>
          </div>
          <div class="result-stat">
            <div class="result-stat-label">Dimensions</div>
            <div class="result-stat-value">${decodedDims.w} × ${decodedDims.h}</div>
          </div>
          <div class="result-stat">
            <div class="result-stat-label">Removed / Kept</div>
            <div class="result-stat-value">${v.removedFields.length} / ${preservedCount}</div>
          </div>
        </div>
        <button class="btn-download" onclick="handleDownload('${escapeHtml(outFilename)}')" style="background:${toolState.config.accent};">
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5"
            stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
            <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/>
            <polyline points="7 10 12 15 17 10"/>
            <line x1="12" y1="15" x2="12" y2="3"/>
          </svg>
          Download Cleaned Image
        </button>
      </div>

      <div class="exif-verify-card verified-ok">
        <strong>🔍 Post-Processing Verification Passed</strong>
        <ul class="exif-verify-list">
          <li>All ${v.removedFields.length} selected field(s) confirmed removed on re-scan.</li>
          <li>${preservedCount} unselected metadata field(s) confirmed preserved intact.</li>
          <li>Format (${res.format.toUpperCase()}) and dimensions (${decodedDims.w} × ${decodedDims.h}) unchanged; no pixel re-encoding performed.</li>
        </ul>
        <details style="margin-top:10px;font-size:12.5px;">
          <summary style="cursor:pointer;font-weight:600;color:var(--text-primary);">View removed fields (${v.removedFields.length})</summary>
          <ul class="exif-verify-list">${removedListHtml}</ul>
        </details>
      </div>
    `;
  } catch (err) {
    resultEl.innerHTML = '';
    showError(resultEl, err.message || 'Metadata removal failed.');
  } finally {
    if (removeBtn) removeBtn.disabled = toolState.exifSelectedIds.size === 0;
  }
}


function renderExifProvenanceSection() {
  const provEl = document.getElementById('exifProvenanceSection');
  const scan = toolState.exifScan;
  if (!provEl || !scan || !scan.provenanceReport) return;

  const r = scan.provenanceReport;
  let badgeClass = 'none';
  let badgeText = 'No AI Metadata Found';
  if (r.aiStatus === 'explicit_ai') {
    badgeClass = 'ai';
    badgeText = 'AI-Generated Metadata Detected';
  } else if (r.aiStatus === 'ai_assisted') {
    badgeClass = 'ai';
    badgeText = 'AI-Assisted Metadata Detected';
  } else if (r.c2pa.present) {
    badgeClass = 'c2pa';
    badgeText = 'Content Credentials (C2PA) Present';
  }

  const aiText = r.aiIndicators.length > 0
    ? `${r.aiIndicators.length} explicit indicator(s) found`
    : 'None detected (not proof of non-AI origin)';

  const c2paText = r.c2pa.present
    ? `Detected in ${r.c2pa.container} (signature not verified offline)`
    : 'Not found';

  const swText = r.editingSoftware.length > 0
    ? r.editingSoftware.map(function (s) { return s.value; }).join(', ')
    : 'None detected';

  const histText = r.provenanceHistory.length > 0
    ? `${r.provenanceHistory.length} provenance item(s) available`
    : 'None detected';

  let detailsHtml = '';
  if (r.aiIndicators.length > 0) {
    detailsHtml += `
      <details class="exif-prov-details" open>
        <summary>AI-Related Indicators (${r.aiIndicators.length})</summary>
        <ul class="exif-verify-list">
          ${r.aiIndicators.map(function (ind) {
            return `<li><strong>${escapeHtml(ind.kind)}</strong> (${escapeHtml(ind.source)} — ${escapeHtml(ind.field)}): ${escapeHtml(ind.value)}</li>`;
          }).join('')}
        </ul>
      </details>
    `;
  }
  if (r.provenanceHistory.length > 0) {
    detailsHtml += `
      <details class="exif-prov-details">
        <summary>Provenance &amp; Content Credentials Details (${r.provenanceHistory.length})</summary>
        <ul class="exif-verify-list">
          ${r.provenanceHistory.map(function (h) {
            return `<li><strong>${escapeHtml(h.source)}:</strong> ${escapeHtml(h.detail)}</li>`;
          }).join('')}
        </ul>
      </details>
    `;
  }
  if (r.unverifiedNotes.length > 0) {
    detailsHtml += `
      <details class="exif-prov-details">
        <summary>Information That Could Not Be Verified (${r.unverifiedNotes.length})</summary>
        <ul class="exif-verify-list">
          ${r.unverifiedNotes.map(function (n) { return `<li>${escapeHtml(n)}</li>`; }).join('')}
        </ul>
      </details>
    `;
  }

  provEl.innerHTML = `
    <div class="exif-provenance-card">
      <div class="exif-provenance-header">
        <span class="exif-provenance-title">🔍 AI &amp; Content Provenance Information</span>
        <span class="exif-prov-badge ${badgeClass}">${escapeHtml(badgeText)}</span>
      </div>
      <p class="exif-prov-summary">${escapeHtml(r.aiSummary)}</p>
      <div class="exif-prov-grid">
        <div class="exif-prov-item">
          <div class="exif-prov-item-label">AI-Related Metadata</div>
          <div class="exif-prov-item-val">${escapeHtml(aiText)}</div>
        </div>
        <div class="exif-prov-item">
          <div class="exif-prov-item-label">Content Credentials / C2PA</div>
          <div class="exif-prov-item-val">${escapeHtml(c2paText)}</div>
        </div>
        <div class="exif-prov-item">
          <div class="exif-prov-item-label">Editing Software Detected</div>
          <div class="exif-prov-item-val">${escapeHtml(swText)}</div>
        </div>
        <div class="exif-prov-item">
          <div class="exif-prov-item-label">Provenance History</div>
          <div class="exif-prov-item-val">${escapeHtml(histText)}</div>
        </div>
      </div>
      ${detailsHtml}
    </div>
  `;
  provEl.style.display = 'block';
}
