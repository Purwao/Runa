// chat-ipc.js or chatHandlers.js
import { ipcMain } from "electron";
import databaseService from "../database/index.js";

console.log("✅ Chat IPC Loaded with Database");

// Get database instance
const db = databaseService.getDb();

// Prepare statements for better performance
const getAllChatsStmt = db.prepare(`
  SELECT * FROM chats 
  ORDER BY created_at DESC
`);

const getChatByIdStmt = db.prepare(`
  SELECT * FROM chats WHERE id = ?
`);

const createChatStmt = db.prepare(`
  INSERT INTO chats (title, created_at, updated_at) 
  VALUES (?, ?, ?)
`);

const updateChatStmt = db.prepare(`
  UPDATE chats 
  SET 
    title = ?,
    updated_at = ?
  WHERE id = ?
`);

const deleteChatStmt = db.prepare(`
  DELETE FROM chats WHERE id = ?
`);

// Messages statements
const getMessagesByChatIdStmt = db.prepare(`
  SELECT * FROM messages 
  WHERE chat_id = ?
  ORDER BY created_at ASC
`);

const getMessageByIdStmt = db.prepare(`
  SELECT * FROM messages WHERE id = ?
`);

const createMessageStmt = db.prepare(`
  INSERT INTO messages (chat_id, role, text, expression, created_at) 
  VALUES (?, ?, ?, ?, ?)
`);

const updateMessageExpressionStmt = db.prepare(`
  UPDATE messages 
  SET expression = ?
  WHERE id = ?
`);

const deleteMessagesByChatIdStmt = db.prepare(`
  DELETE FROM messages WHERE chat_id = ?
`);

export function registerChatHandlers() {
  // =============================================
  // CHAT HANDLERS
  // =============================================

  ipcMain.handle("chats:getAll", () => {
    try {
      const chats = getAllChatsStmt.all();
      return chats;
    } catch (error) {
      console.error("Error getting chats:", error);
      throw error;
    }
  });

  ipcMain.handle("chats:getById", (_, id) => {
    try {
      const chat = getChatByIdStmt.get(id);
      if (!chat) {
        throw new Error(`Chat with id ${id} not found`);
      }
      return chat;
    } catch (error) {
      console.error("Error getting chat:", error);
      throw error;
    }
  });

  ipcMain.handle("chats:create", (_, chatData) => {
    try {
      const { title } = chatData;
      const now = new Date().toISOString();
      
      const info = createChatStmt.run(title, now, now);
      
      // Get the created chat
      const newChat = getChatByIdStmt.get(info.lastInsertRowid);
      
      return newChat;
    } catch (error) {
      console.error("Error creating chat:", error);
      throw error;
    }
  });

  ipcMain.handle("chats:update", (_, { id, title }) => {
    try {
      const now = new Date().toISOString();
      
      const result = updateChatStmt.run(title, now, id);
      
      if (result.changes === 0) {
        throw new Error(`Chat with id ${id} not found`);
      }
      
      // Return updated chat
      const updatedChat = getChatByIdStmt.get(id);
      return updatedChat;
    } catch (error) {
      console.error("Error updating chat:", error);
      throw error;
    }
  });

  ipcMain.handle("chats:delete", (_, id) => {
    try {
      // Messages will be deleted automatically due to ON DELETE CASCADE
      const result = deleteChatStmt.run(id);
      
      if (result.changes === 0) {
        throw new Error(`Chat with id ${id} not found`);
      }
      
      return { success: true, deletedId: id };
    } catch (error) {
      console.error("Error deleting chat:", error);
      throw error;
    }
  });

  // =============================================
  // MESSAGE HANDLERS
  // =============================================

  ipcMain.handle("messages:getByChatId", (_, chatId) => {
    try {
      // First check if chat exists
      const chat = getChatByIdStmt.get(chatId);
      if (!chat) {
        throw new Error(`Chat with id ${chatId} not found`);
      }
      
      const messages = getMessagesByChatIdStmt.all(chatId);
      return messages;
    } catch (error) {
      console.error("Error getting messages:", error);
      throw error;
    }
  });

  ipcMain.handle("messages:getById", (_, id) => {
    try {
      const message = getMessageByIdStmt.get(id);
      if (!message) {
        throw new Error(`Message with id ${id} not found`);
      }
      return message;
    } catch (error) {
      console.error("Error getting message:", error);
      throw error;
    }
  });

  ipcMain.handle("messages:create", (_, messageData) => {
    try {
      const { chatId, role, text, expression } = messageData;
      const now = new Date().toISOString();
      
      // First check if chat exists
      const chat = getChatByIdStmt.get(chatId);
      if (!chat) {
        throw new Error(`Chat with id ${chatId} not found`);
      }
      
      // Insert message
      const info = createMessageStmt.run(
        chatId,
        role,
        text,
        expression || null,
        now
      );
      
      // Update chat's updated_at timestamp
      const updateChatResult = updateChatStmt.run(
        chat.title,
        now,
        chatId
      );
      
      // Get the created message
      const newMessage = getMessageByIdStmt.get(info.lastInsertRowid);
      
      return newMessage;
    } catch (error) {
      console.error("Error creating message:", error);
      throw error;
    }
  });

  ipcMain.handle("messages:updateExpression", (_, { id, expression }) => {
    try {
      const result = updateMessageExpressionStmt.run(expression, id);
      
      if (result.changes === 0) {
        throw new Error(`Message with id ${id} not found`);
      }
      
      // Return updated message
      const updatedMessage = getMessageByIdStmt.get(id);
      return updatedMessage;
    } catch (error) {
      console.error("Error updating message expression:", error);
      throw error;
    }
  });

  ipcMain.handle("messages:deleteByChatId", (_, chatId) => {
    try {
      const result = deleteMessagesByChatIdStmt.run(chatId);
      return { success: true, deletedCount: result.changes };
    } catch (error) {
      console.error("Error deleting messages:", error);
      throw error;
    }
  });
}