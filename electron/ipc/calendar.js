import { ipcMain } from 'electron';
import databaseService from '../database/index.js';
import { registerCalendarHandlers as registerHandlers } from './calendarHandlers.js';

export function registerCalendarHandlers() {
  registerHandlers(ipcMain, databaseService.getDb());
}
