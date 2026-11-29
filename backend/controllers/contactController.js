const ContactMessage = require('../models/ContactMessage');

async function submitContactMessage(req, res, next) {
  try {
    const { name, email, subject, message } = req.body;
    const saved = await ContactMessage.create({ name, email, subject, message });
    res.status(201).json({
      success: true,
      message: 'Your inquiry has been received. Our team will respond via email.',
      data: { id: saved._id },
    });
  } catch (err) {
    next(err);
  }
}

module.exports = { submitContactMessage };
