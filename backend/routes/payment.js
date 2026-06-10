const express = require('express');
const router = express.Router();
const stripe = require('stripe')(process.env.STRIPE_SECRET_KEY || 'sk_test_dummy');

router.post('/create-checkout-session', async (req, res) => {
  const { planName, price } = req.body;
  try {
    // Retornamos directamente una URL de simulación local en nuestro frontend
    res.json({ url: `http://localhost:5173/mock-checkout?plan=${planName}&price=${price}` });
  } catch (error) {
    res.status(500).json({ error: 'Error al iniciar la pasarela simulada' });
  }
});

module.exports = router;
