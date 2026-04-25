const express = require('express');
const cors = require('cors');
const fs = require('fs');
const path = require('path');
const multer = require('multer');
const jwt = require('jsonwebtoken');
const { verifyToken, JWT_SECRET } = require('./middleware/auth');

const app = express();
const PORT = process.env.PORT || 3000;

// Admin credentials
const ADMIN_USERNAME = process.env.ADMIN_USERNAME || 'admin';
const ADMIN_PASSWORD = process.env.ADMIN_PASSWORD || 'admin123';

// Paths
const DATA_FILE = path.join(__dirname, '../data/products.json');
const UPLOADS_DIR = path.join(__dirname, '../uploads');
const FRONTEND_DIR = path.join(__dirname, '../frontend');

// Ensure uploads directory exists
if (!fs.existsSync(UPLOADS_DIR)) {
    fs.mkdirSync(UPLOADS_DIR, { recursive: true });
}

// Multer storage configuration for product images
const storage = multer.diskStorage({
    destination: (req, file, cb) => {
        cb(null, UPLOADS_DIR);
    },
    filename: (req, file, cb) => {
        const ext = path.extname(file.originalname);
        cb(null, Date.now() + ext);
    }
});
const upload = multer({ storage });

// Middleware
app.use(cors());
app.use(express.json());
app.use(express.urlencoded({ extended: true }));

// Static files
app.use(express.static(FRONTEND_DIR));
app.use('/uploads', express.static(UPLOADS_DIR));

// Helper: Read products
const readProducts = () => {
    try {
        if (!fs.existsSync(DATA_FILE)) {
            // Seed data will be written from another file, but handle empty case
            return [];
        }
        const data = fs.readFileSync(DATA_FILE, 'utf8');
        return JSON.parse(data);
    } catch (error) {
        console.error("Error reading products:", error);
        return [];
    }
};

// Helper: Write products
const writeProducts = (products) => {
    try {
        fs.writeFileSync(DATA_FILE, JSON.stringify(products, null, 2));
    } catch (error) {
        console.error("Error writing products:", error);
    }
};

// --- AUTHENTICATION --- //
app.post('/api/login', (req, res) => {
    const { username, password } = req.body;
    
    if (username === ADMIN_USERNAME && password === ADMIN_PASSWORD) {
        const token = jwt.sign({ role: 'admin' }, JWT_SECRET, { expiresIn: '24h' });
        res.json({ success: true, token });
    } else {
        res.status(401).json({ success: false, message: 'Invalid credentials' });
    }
});

// --- API ENDPOINTS --- //

// Get all products
app.get('/api/products', (req, res) => {
    const products = readProducts();
    res.json(products);
});

// Get a single product
app.get('/api/products/:id', (req, res) => {
    const products = readProducts();
    const product = products.find(p => p.id === parseInt(req.params.id));
    if (product) {
        res.json(product);
    } else {
        res.status(404).json({ message: 'Product not found' });
    }
});

// Add a new product
app.post('/api/products', verifyToken, upload.single('imageFile'), (req, res) => {
    const products = readProducts();
    const { name, price, description, category, imageUrl } = req.body;
    
    let finalImage = imageUrl;
    if (req.file) {
        // If image uploaded, save the relative path
        finalImage = '/uploads/' + req.file.filename;
    }

    const newProduct = {
        id: products.length > 0 ? Math.max(...products.map(p => p.id)) + 1 : 1,
        name,
        price: parseFloat(price),
        description,
        category,
        image: finalImage || 'https://via.placeholder.com/600x600?text=No+Image'
    };

    products.push(newProduct);
    writeProducts(products);
    
    res.status(201).json(newProduct);
});

// Update a product
app.put('/api/products/:id', verifyToken, upload.single('imageFile'), (req, res) => {
    const products = readProducts();
    const index = products.findIndex(p => p.id === parseInt(req.params.id));
    
    if (index === -1) {
        return res.status(404).json({ message: 'Product not found' });
    }

    const { name, price, description, category, imageUrl } = req.body;
    
    let finalImage = products[index].image;
    if (req.file) {
        finalImage = '/uploads/' + req.file.filename;
    } else if (imageUrl) {
        finalImage = imageUrl;
    }

    products[index] = {
        ...products[index],
        name: name || products[index].name,
        price: price ? parseFloat(price) : products[index].price,
        description: description || products[index].description,
        category: category || products[index].category,
        image: finalImage
    };

    writeProducts(products);
    res.json(products[index]);
});

// Delete a product
app.delete('/api/products/:id', verifyToken, (req, res) => {
    let products = readProducts();
    const index = products.findIndex(p => p.id === parseInt(req.params.id));
    
    if (index === -1) {
        return res.status(404).json({ message: 'Product not found' });
    }

    products = products.filter(p => p.id !== parseInt(req.params.id));
    writeProducts(products);
    
    res.json({ message: 'Product deleted successfully' });
});

app.listen(PORT, () => {
    console.log(`Server is running on http://localhost:${PORT}`);
});
