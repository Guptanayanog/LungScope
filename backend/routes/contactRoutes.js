const express = require('express');
const rateLimit = require('express-rate-limit');
const { submitContactMessage } = require('../controllers/contactController');
const { validate } = require('../middleware/auth');
const { contactSchema } = require('../utils/validationSchemas');

const router = express.Router();

const contactLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 15,
  skip: () => process.env.NODE_ENV === 'test',
});

router.post('/', contactLimiter, validate(contactSchema), submitContactMessage);

module.exports = router;
