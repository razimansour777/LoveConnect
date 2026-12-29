// /api/meta: lists, validation rules and Hebrew texts, so the client uses the same data as the server.
const express = require('express');
const options = require('../data/options.json');
const validation = require('../data/validation.json');
const messages = require('../data/messages.json');
const searchConfig = require('../data/search.json');
const chatConfig = require('../data/chat.json');
const adminConfig = require('../data/admin.json');

const router = express.Router();

// Search settings for the client: labels only, never the ORDER BY SQL.
const search = {
  page_size: searchConfig.page_size,
  default_sort: searchConfig.default_sort,
  sorts: searchConfig.sorts.map(({ value, label }) => ({ value, label })),
};

// Admin settings for the client: filter labels and page sizes, never the WHERE SQL.
const admin = {
  logs_page_size: adminConfig.logs_page_size,
  search_max_length: adminConfig.search_max_length,
  default_user_filter: adminConfig.default_user_filter,
  user_filters: adminConfig.user_filters.map(({ value, label }) => ({ value, label })),
};

// GET /api/meta -> lists, validation rules and Hebrew texts, so the client uses the same data as the server.
router.get('/', (req, res) => {
  res.json({
    ok: true,
    options,
    validation,
    search,
    chat: chatConfig,
    admin,
    messages: { errors: messages.errors, success: messages.success },
  });
});

module.exports = router;
