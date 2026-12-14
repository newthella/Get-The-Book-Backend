const express = require('express');
const { createBookController, getBookOptions } = require('../controllers/book.controller');

function createBookOptionsRouter() {
  const router = express.Router();
  router.get('/', getBookOptions);
  return router;
}

function createBookRouter({ bookService, coverService, apiKeyAuth, coverUpload }) {
  const router = express.Router();
  const controller = createBookController({ bookService, coverService });

  router.get('/', controller.list);
  router.get('/:id', controller.getById);
  router.post('/', apiKeyAuth, controller.create);
  router.put('/:id', apiKeyAuth, controller.update);
  router.delete('/:id', apiKeyAuth, controller.remove);
  if (coverService && coverUpload) {
    router.put('/:id/cover', apiKeyAuth, coverUpload, controller.replaceCover);
  }

  return router;
}

module.exports = {
  createBookOptionsRouter,
  createBookRouter,
};
