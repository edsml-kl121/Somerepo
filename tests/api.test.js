'use strict';

const { describe, it, before, beforeEach } = require('node:test');
const assert = require('node:assert/strict');
const supertest = require('supertest');
const { app } = require('../server');

const request = supertest(app);

beforeEach(() => {
  app.locals.reset();
});

describe('GET /api/columns', () => {
  it('returns all three default columns', async () => {
    const res = await request.get('/api/columns').expect(200);
    assert.equal(res.body.length, 3);
    assert.deepEqual(res.body.map(c => c.id), ['todo', 'inprogress', 'done']);
  });
});

describe('GET /api/cards', () => {
  it('returns all default cards', async () => {
    const res = await request.get('/api/cards').expect(200);
    assert.equal(res.body.length, 5);
  });

  it('filters cards by columnId', async () => {
    const res = await request.get('/api/cards?columnId=todo').expect(200);
    assert.ok(res.body.length > 0);
    res.body.forEach(c => assert.equal(c.columnId, 'todo'));
  });
});

describe('POST /api/cards', () => {
  it('creates a new card', async () => {
    const res = await request
      .post('/api/cards')
      .send({ title: 'New task', columnId: 'todo' })
      .expect(201);
    assert.equal(res.body.title, 'New task');
    assert.equal(res.body.columnId, 'todo');
    assert.ok(res.body.id);
  });

  it('returns 400 when title is missing', async () => {
    await request.post('/api/cards').send({ columnId: 'todo' }).expect(400);
  });

  it('returns 400 for invalid columnId', async () => {
    await request.post('/api/cards').send({ title: 'X', columnId: 'nonexistent' }).expect(400);
  });
});

describe('PATCH /api/cards/:id', () => {
  it('moves a card to another column', async () => {
    const res = await request
      .patch('/api/cards/1')
      .send({ columnId: 'done' })
      .expect(200);
    assert.equal(res.body.columnId, 'done');
  });

  it('updates title and description', async () => {
    const res = await request
      .patch('/api/cards/1')
      .send({ title: 'Updated', description: 'New desc' })
      .expect(200);
    assert.equal(res.body.title, 'Updated');
    assert.equal(res.body.description, 'New desc');
  });

  it('returns 404 for unknown card', async () => {
    await request.patch('/api/cards/9999').send({ title: 'X' }).expect(404);
  });

  it('returns 400 for invalid columnId', async () => {
    await request.patch('/api/cards/1').send({ columnId: 'invalid' }).expect(400);
  });
});

describe('DELETE /api/cards/:id', () => {
  it('deletes an existing card', async () => {
    await request.delete('/api/cards/1').expect(204);
    const res = await request.get('/api/cards').expect(200);
    assert.ok(!res.body.find(c => c.id === 1));
  });

  it('returns 404 for unknown card', async () => {
    await request.delete('/api/cards/9999').expect(404);
  });
});
