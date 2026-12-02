const { SUPABASE_URL, SUPABASE_ANON_KEY, sendJson, readBody, getQuery } = require('./_shared');

function mapDbProduct(row) {
  return {
    id: row.id,
    brand: row.brand,
    name: row.name,
    description: row.description,
    price: Number(row.price),
    oldPrice: Number(row.old_price ?? row.oldPrice ?? row.price),
    category: row.category,
    rating: Number(row.rating),
    reviews: Number(row.reviews),
    isNew: Boolean(row.is_new ?? row.isNew),
    deal: Boolean(row.deal),
    img: row.img,
    color: row.color || 'Buyzen pick',
    stock: Number(row.stock ?? 25)
  };
}

module.exports = async function handler(req, res) {
  if (req.method === 'GET') {
    const q = getQuery(req);
    const category = q.get('category');
    const search = (q.get('q') || '').trim().toLowerCase();
    const filter = q.get('filter') || 'all';
    const sort = q.get('sort') || 'featured';

    try {
      const response = await fetch(`${SUPABASE_URL}/rest/v1/products?select=*&order=id.asc`, {
        headers: {
          apikey: SUPABASE_ANON_KEY,
          Authorization: `Bearer ${SUPABASE_ANON_KEY}`
        }
      });

      if (!response.ok) {
        return sendJson(res, 502, { ok: false, error: 'Failed to load catalog from Supabase' });
      }

      const rows = await response.json();
      let items = rows.map(mapDbProduct);

      if (category && category !== 'All') {
        items = items.filter((p) => p.category === category);
      }
      if (filter === 'new') {
        items = items.filter((p) => p.isNew);
      } else if (filter === 'deal') {
        items = items.filter((p) => p.deal);
      }
      if (search) {
        items = items.filter((p) => `${p.name} ${p.brand} ${p.category}`.toLowerCase().includes(search));
      }
      if (sort === 'price-low') items.sort((a, b) => a.price - b.price);
      if (sort === 'price-high') items.sort((a, b) => b.price - a.price);
      if (sort === 'rating') items.sort((a, b) => b.rating - a.rating);

      return sendJson(res, 200, { ok: true, source: 'supabase', count: items.length, products: items });
    } catch (err) {
      return sendJson(res, 500, { ok: false, error: err.message || 'Server error' });
    }
  }

  if (req.method === 'POST' || req.method === 'PUT') {
    const body = await readBody(req);
    const price = Number(body.price);
    const oldPrice = Number(body.oldPrice || price);

    if (!body.name || !body.brand || !body.category || !Number.isFinite(price) || price <= 0) {
      return sendJson(res, 400, { ok: false, error: 'Brand, product name, category, and a valid price are required.' });
    }

    const product = {
      id: body.id ? Number(body.id) : Date.now(),
      brand: String(body.brand).trim().toUpperCase(),
      name: String(body.name).trim(),
      description: String(body.description || `${body.color || 'Buyzen pick'}. Curated everyday pick from ${String(body.brand).trim().toUpperCase()}.`),
      price: Math.round(price),
      oldPrice: Math.round(oldPrice >= price ? oldPrice : price),
      category: String(body.category).trim(),
      rating: Number(body.rating || 4.7),
      reviews: Number(body.reviews || 12),
      isNew: body.isNew !== undefined ? Boolean(body.isNew) : true,
      deal: oldPrice > price,
      img: body.img || 'https://images.unsplash.com/photo-1523275335684-37898b6baf30?auto=format&fit=crop&w=700&q=85',
      color: body.color || 'Buyzen pick',
      stock: Number(body.stock || 30)
    };

    return sendJson(res, req.method === 'POST' ? 201 : 200, {
      ok: true,
      persisted: 'demo-session',
      product
    });
  }

  if (req.method === 'DELETE') {
    const q = getQuery(req);
    const id = Number(q.get('id'));
    if (!id) return sendJson(res, 400, { ok: false, error: 'Product ID required' });
    return sendJson(res, 200, { ok: true, deletedId: id, persisted: 'demo-session' });
  }

  return sendJson(res, 405, { ok: false, error: 'Method not allowed' });
};
