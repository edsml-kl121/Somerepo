'use strict';

const express = require('express');
const path = require('path');

const app = express();
app.use(express.json());
app.use(express.static(path.join(__dirname, 'public')));

// In-memory data store
let columns = [
  { id: 'todo', title: 'To Do' },
  { id: 'inprogress', title: 'In Progress' },
  { id: 'done', title: 'Done' },
];

let cards = [
  { id: 1, title: 'Set up project structure', description: 'Create initial folders and files', columnId: 'todo' },
  { id: 2, title: 'Design database schema', description: 'Plan tables and relationships', columnId: 'todo' },
  { id: 3, title: 'Build REST API', description: 'Implement CRUD endpoints', columnId: 'inprogress' },
  { id: 4, title: 'Write unit tests', description: 'Cover all major code paths', columnId: 'inprogress' },
  { id: 5, title: 'Deploy to production', description: 'Configure CI/CD pipeline', columnId: 'done' },
];

let nextCardId = 6;

// GET all columns
app.get('/api/columns', (req, res) => {
  res.json(columns);
});

// GET all cards (optionally filtered by columnId)
app.get('/api/cards', (req, res) => {
  const { columnId } = req.query;
  if (columnId) {
    return res.json(cards.filter(c => c.columnId === columnId));
  }
  res.json(cards);
});

// POST create a new card
app.post('/api/cards', (req, res) => {
  const { title, description, columnId } = req.body;
  if (!title || !columnId) {
    return res.status(400).json({ error: 'title and columnId are required' });
  }
  if (!columns.find(col => col.id === columnId)) {
    return res.status(400).json({ error: 'Invalid columnId' });
  }
  const card = { id: nextCardId++, title, description: description || '', columnId };
  cards.push(card);
  res.status(201).json(card);
});

// PATCH update a card (move to another column or edit)
app.patch('/api/cards/:id', (req, res) => {
  const id = parseInt(req.params.id, 10);
  const card = cards.find(c => c.id === id);
  if (!card) {
    return res.status(404).json({ error: 'Card not found' });
  }
  const { title, description, columnId } = req.body;
  if (columnId && !columns.find(col => col.id === columnId)) {
    return res.status(400).json({ error: 'Invalid columnId' });
  }
  if (title !== undefined) card.title = title;
  if (description !== undefined) card.description = description;
  if (columnId !== undefined) card.columnId = columnId;
  res.json(card);
});

// DELETE a card
app.delete('/api/cards/:id', (req, res) => {
  const id = parseInt(req.params.id, 10);
  const index = cards.findIndex(c => c.id === id);
  if (index === -1) {
    return res.status(404).json({ error: 'Card not found' });
  }
  cards.splice(index, 1);
  res.status(204).send();
});

// Expose internals for testing
app.locals.getCards = () => cards;
app.locals.getColumns = () => columns;
app.locals.reset = () => {
  columns = [
    { id: 'todo', title: 'To Do' },
    { id: 'inprogress', title: 'In Progress' },
    { id: 'done', title: 'Done' },
  ];
  cards = [
    { id: 1, title: 'Set up project structure', description: 'Create initial folders and files', columnId: 'todo' },
    { id: 2, title: 'Design database schema', description: 'Plan tables and relationships', columnId: 'todo' },
    { id: 3, title: 'Build REST API', description: 'Implement CRUD endpoints', columnId: 'inprogress' },
    { id: 4, title: 'Write unit tests', description: 'Cover all major code paths', columnId: 'inprogress' },
    { id: 5, title: 'Deploy to production', description: 'Configure CI/CD pipeline', columnId: 'done' },
  ];
  nextCardId = 6;
};

const PORT = process.env.PORT || 3000;

let server;
if (require.main === module) {
  server = app.listen(PORT, () => {
    console.log(`Kanban board running at http://localhost:${PORT}`);
  });
}

module.exports = { app };
