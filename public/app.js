'use strict';

// ─── State ──────────────────────────────────────────────────────────────────
let columns = [];
let cards = [];
let draggedCardId = null;
let editingCardId = null;
let activeColumnId = null;

// ─── DOM Refs ────────────────────────────────────────────────────────────────
const board          = document.getElementById('board');
const modalOverlay   = document.getElementById('modal-overlay');
const modalTitle     = document.getElementById('modal-title');
const cardTitleInput = document.getElementById('card-title-input');
const cardDescInput  = document.getElementById('card-desc-input');
const modalSave      = document.getElementById('modal-save');
const modalCancel    = document.getElementById('modal-cancel');

// ─── API helpers ─────────────────────────────────────────────────────────────
async function api(method, path, body) {
  const res = await fetch(path, {
    method,
    headers: body ? { 'Content-Type': 'application/json' } : {},
    body: body ? JSON.stringify(body) : undefined,
  });
  if (res.status === 204) return null;
  if (!res.ok) {
    const err = await res.json().catch(() => ({ error: res.statusText }));
    throw new Error(err.error || res.statusText);
  }
  return res.json();
}

// ─── Data loading ─────────────────────────────────────────────────────────────
async function loadData() {
  [columns, cards] = await Promise.all([
    api('GET', '/api/columns'),
    api('GET', '/api/cards'),
  ]);
  render();
}

// ─── Rendering ───────────────────────────────────────────────────────────────
function render() {
  board.innerHTML = '';
  columns.forEach(col => {
    const colCards = cards.filter(c => c.columnId === col.id);
    board.appendChild(buildColumn(col, colCards));
  });
}

function buildColumn(col, colCards) {
  const section = document.createElement('section');
  section.className = 'column';
  section.dataset.columnId = col.id;

  // Header
  const header = document.createElement('div');
  header.className = 'column-header';
  header.innerHTML = `<h2>${escHtml(col.title)}</h2><span class="column-badge">${colCards.length}</span>`;
  section.appendChild(header);

  // Cards list
  const list = document.createElement('div');
  list.className = 'cards-list';
  list.dataset.columnId = col.id;

  colCards.forEach(card => list.appendChild(buildCard(card)));

  // Drag-over events on the list
  list.addEventListener('dragover', onDragOver);
  list.addEventListener('dragenter', onDragEnter);
  list.addEventListener('dragleave', onDragLeave);
  list.addEventListener('drop', e => onDrop(e, col.id));

  section.appendChild(list);

  // Add card button
  const addBtn = document.createElement('button');
  addBtn.className = 'add-card-btn';
  addBtn.innerHTML = '&#43; Add card';
  addBtn.setAttribute('aria-label', `Add card to ${col.title}`);
  addBtn.addEventListener('click', () => openAddModal(col.id));
  section.appendChild(addBtn);

  return section;
}

function buildCard(card) {
  const div = document.createElement('div');
  div.className = 'card';
  div.draggable = true;
  div.dataset.cardId = card.id;

  div.innerHTML = `
    <div class="card-title">${escHtml(card.title)}</div>
    ${card.description ? `<div class="card-description">${escHtml(card.description)}</div>` : ''}
    <div class="card-actions">
      <button class="card-btn card-btn-edit" aria-label="Edit card">&#9998; Edit</button>
      <button class="card-btn card-btn-delete" aria-label="Delete card">&#128465; Delete</button>
    </div>
  `;

  div.querySelector('.card-btn-edit').addEventListener('click', () => openEditModal(card));
  div.querySelector('.card-btn-delete').addEventListener('click', () => deleteCard(card.id));

  div.addEventListener('dragstart', e => onDragStart(e, card.id));
  div.addEventListener('dragend', onDragEnd);

  return div;
}

// ─── Drag & Drop ─────────────────────────────────────────────────────────────
function onDragStart(e, cardId) {
  draggedCardId = cardId;
  e.currentTarget.classList.add('dragging');
  e.dataTransfer.effectAllowed = 'move';
  e.dataTransfer.setData('text/plain', String(cardId));
}

function onDragEnd(e) {
  e.currentTarget.classList.remove('dragging');
  document.querySelectorAll('.column').forEach(c => c.classList.remove('drag-over'));
  draggedCardId = null;
}

function onDragOver(e) {
  e.preventDefault();
  e.dataTransfer.dropEffect = 'move';
}

function onDragEnter(e) {
  e.preventDefault();
  const col = e.currentTarget.closest('.column');
  if (col) col.classList.add('drag-over');
}

function onDragLeave(e) {
  const col = e.currentTarget.closest('.column');
  if (col && !col.contains(e.relatedTarget)) col.classList.remove('drag-over');
}

async function onDrop(e, targetColumnId) {
  e.preventDefault();
  const col = e.currentTarget.closest('.column');
  if (col) col.classList.remove('drag-over');

  if (draggedCardId === null) return;

  const card = cards.find(c => c.id === draggedCardId);
  if (!card || card.columnId === targetColumnId) return;

  try {
    const updated = await api('PATCH', `/api/cards/${draggedCardId}`, { columnId: targetColumnId });
    cards = cards.map(c => (c.id === updated.id ? updated : c));
    render();
  } catch (err) {
    alert(`Failed to move card: ${err.message}`);
  }
}

// ─── Modal helpers ────────────────────────────────────────────────────────────
function openAddModal(columnId) {
  editingCardId = null;
  activeColumnId = columnId;
  modalTitle.textContent = 'Add Card';
  cardTitleInput.value = '';
  cardDescInput.value = '';
  showModal();
}

function openEditModal(card) {
  editingCardId = card.id;
  activeColumnId = card.columnId;
  modalTitle.textContent = 'Edit Card';
  cardTitleInput.value = card.title;
  cardDescInput.value = card.description;
  showModal();
}

function showModal() {
  modalOverlay.classList.remove('hidden');
  cardTitleInput.focus();
}

function hideModal() {
  modalOverlay.classList.add('hidden');
}

modalCancel.addEventListener('click', hideModal);
modalOverlay.addEventListener('click', e => {
  if (e.target === modalOverlay) hideModal();
});
document.addEventListener('keydown', e => {
  if (e.key === 'Escape') hideModal();
});

modalSave.addEventListener('click', async () => {
  const title = cardTitleInput.value.trim();
  if (!title) {
    cardTitleInput.focus();
    cardTitleInput.classList.add('error');
    return;
  }
  cardTitleInput.classList.remove('error');
  const description = cardDescInput.value.trim();

  try {
    if (editingCardId !== null) {
      const updated = await api('PATCH', `/api/cards/${editingCardId}`, { title, description });
      cards = cards.map(c => (c.id === updated.id ? updated : c));
    } else {
      const newCard = await api('POST', '/api/cards', { title, description, columnId: activeColumnId });
      cards.push(newCard);
    }
    hideModal();
    render();
  } catch (err) {
    alert(`Failed to save card: ${err.message}`);
  }
});

// ─── Delete card ─────────────────────────────────────────────────────────────
async function deleteCard(cardId) {
  if (!confirm('Delete this card?')) return;
  try {
    await api('DELETE', `/api/cards/${cardId}`);
    cards = cards.filter(c => c.id !== cardId);
    render();
  } catch (err) {
    alert(`Failed to delete card: ${err.message}`);
  }
}

// ─── Utility ──────────────────────────────────────────────────────────────────
function escHtml(str) {
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#039;');
}

// ─── Bootstrap ───────────────────────────────────────────────────────────────
loadData();
