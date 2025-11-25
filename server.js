// server.js (full version)
const express = require('express');
const fetch = require('node-fetch');
const bodyParser = require('body-parser');
const cors = require('cors');
const helmet = require('helmet');

const app = express();
app.use(helmet());
app.use(cors());
app.use(bodyParser.json());
app.use(express.static('public'));

const RAPNET_CLIENT_ID = process.env.RAPNET_CLIENT_ID;
const RAPNET_CLIENT_SECRET = process.env.RAPNET_CLIENT_SECRET;
const SHOPIFY_STORE = process.env.SHOPIFY_STORE;
const SHOPIFY_ADMIN_TOKEN = process.env.SHOPIFY_ADMIN_TOKEN;

async function getRapnetToken() {
  const resp = await fetch("https://instantinventory.rapnet.com/api/auth", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      client_id: RAPNET_CLIENT_ID,
      client_secret: RAPNET_CLIENT_SECRET
    })
  });
  const data = await resp.json();
  return data.access_token;
}

app.get('/diamonds', async (req, res) => {
  try {
    const token = await getRapnetToken();
    const resp = await fetch("https://instantinventory.rapnet.com/api/diamond/list", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${token}`,
        "Content-Type": "application/json"
      },
      body: JSON.stringify({ page: 1, pageSize: 20 })
    });

    const diamonds = await resp.json();
    res.json(diamonds);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.post('/create-product', async (req, res) => {
  try {
    const diamond = req.body.diamond;

    const title = `Diamond ${diamond.stockNumber}`;
    const price = diamond.totalPrice || "0";

    const payload = {
      product: {
        title,
        body_html: "RapNet diamond listing",
        vendor: "RapNet",
        product_type: "Diamond",
        variants: [
          {
            price,
            sku: diamond.stockNumber
          }
        ]
      }
    };

    const resp = await fetch(`https://${SHOPIFY_STORE}/admin/api/2024-10/products.json`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "X-Shopify-Access-Token": SHOPIFY_ADMIN_TOKEN
      },
      body: JSON.stringify(payload)
    });

    const data = await resp.json();
    const variantId = data.product.variants[0].id;
    const addUrl = `https://${SHOPIFY_STORE}/cart/add?id=${variantId}&quantity=1`;

    res.json({ product: data.product, addUrl });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.get("/", (req, res) => {
  res.sendFile(__dirname + "/public/index.html");
});

app.listen(3000, () => console.log("Running on 3000"));
