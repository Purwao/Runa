import assert from 'node:assert/strict';
import { test } from 'node:test';
import Database from 'better-sqlite3';
import { registerCalendarHandlers } from './calendarHandlers.js';

test('calendar IPC supports adding, viewing, editing, and deleting events', () => {
  const db = new Database(':memory:');
  db.exec(`
    CREATE TABLE events (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      title TEXT NOT NULL,
      description TEXT,
      start_date TEXT NOT NULL,
      end_date TEXT NOT NULL,
      start_time TEXT,
      end_time TEXT,
      color TEXT,
      created_at TEXT DEFAULT CURRENT_TIMESTAMP,
      updated_at TEXT DEFAULT CURRENT_TIMESTAMP
    )
  `);

  const handlers = new Map();
  registerCalendarHandlers({ handle: (channel, handler) => handlers.set(channel, handler) }, db);
  const invoke = (channel, ...args) => handlers.get(channel)({}, ...args);

  try {
    const created = invoke('calendar:add-event', {
      title: 'Calendar CRUD check',
      description: 'Created by isolated IPC test',
      start_date: '2099-05-10',
      end_date: '2099-05-10',
      start_time: '09:30',
      end_time: '10:30',
      color: '#70869A',
    });
    assert.equal(created.title, 'Calendar CRUD check');
    assert.equal(created.color, '#70869A');
    assert.equal(created.start_time, '09:30');

    const historical = invoke('calendar:add-event', {
      title: 'Historical calendar check',
      start_date: '2001-01-02',
      end_date: '2001-01-02',
    });

    const listed = invoke('calendar:get-events');
    assert.ok(listed.some((event) => event.id === created.id));
    assert.ok(listed.some((event) => event.id === historical.id), 'historical events should remain visible');

    const updated = invoke('calendar:update-event', created.id, {
      title: 'Edited calendar check',
      description: 'Updated by isolated IPC test',
      start_date: '2099-05-11',
      end_date: '2099-05-11',
      start_time: '11:00',
      end_time: '12:00',
      color: '#A46E6E',
    });
    assert.equal(updated.title, 'Edited calendar check');
    assert.equal(updated.start_date, '2099-05-11');
    assert.equal(updated.start_time, '11:00');
    assert.equal(updated.color, '#A46E6E');

    const deleted = invoke('calendar:delete-event', created.id);
    assert.deepEqual(deleted, { success: true, deletedId: created.id });
    assert.ok(!invoke('calendar:get-events').some((event) => event.id === created.id));
    assert.throws(() => invoke('calendar:update-event', created.id, updated), /not found/);
    assert.throws(() => invoke('calendar:delete-event', created.id), /not found/);
  } finally {
    db.close();
  }
});
