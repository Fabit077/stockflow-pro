// src/context/AppContext.jsx
import { createContext, useContext, useState, useCallback, useEffect } from 'react';
import { loadProducts, saveProducts, loadMovements, saveMovements, resetToDemo } from '../utils/storage';

const AppContext = createContext(null);

export function AppProvider({ children }) {
  const [products, setProducts] = useState(() => loadProducts());
  const [movements, setMovements] = useState(() => loadMovements());
  const [lang, setLang] = useState(() => localStorage.getItem('stockflow_lang') || 'es');
  const [darkMode, setDarkMode] = useState(() => {
    return localStorage.getItem('stockflow_dark') === 'true';
  });
  const [activeTab, setActiveTab] = useState('dashboard');
  const [sidebarOpen, setSidebarOpen] = useState(false);

  useEffect(() => {
    const root = document.documentElement;
    root.classList.toggle('dark', darkMode);
    localStorage.setItem('stockflow_dark', String(darkMode));
  }, [darkMode]);

  useEffect(() => {
    document.documentElement.lang = lang;
    localStorage.setItem('stockflow_lang', lang);
  }, [lang]);

  const updateProducts = useCallback((newProducts) => {
    setProducts(newProducts);
    saveProducts(newProducts);
  }, []);

  const updateMovements = useCallback((newMovements) => {
    setMovements(newMovements);
    saveMovements(newMovements);
  }, []);

  const handleRestore = useCallback(() => {
    const { products: p, movements: m } = resetToDemo();
    setProducts(p);
    setMovements(m);
  }, []);

  const addProduct = useCallback((product) => {
    const newProduct = {
      ...product,
      id: `prod-${Date.now()}`,
    };
    const updated = [...products, newProduct];
    updateProducts(updated);
    return newProduct;
  }, [products, updateProducts]);

  const updateProduct = useCallback((id, data) => {
    const updated = products.map(p => p.id === id ? { ...p, ...data } : p);
    updateProducts(updated);
  }, [products, updateProducts]);

  const deleteProduct = useCallback((id) => {
    const updated = products.filter(p => p.id !== id);
    updateProducts(updated);
  }, [products, updateProducts]);

  const adjustStock = useCallback((id, delta) => {
    const updated = products.map(p => {
      if (p.id === id) {
        return { ...p, stock: Math.max(0, p.stock + delta) };
      }
      return p;
    });
    updateProducts(updated);
  }, [products, updateProducts]);

  const registerMovement = useCallback((movData) => {
    const product = products.find(p => p.id === movData.productId);
    if (!product) return { success: false, error: 'Product not found' };

    if (movData.type === 'sale') {
      if (product.stock < movData.quantity) {
        return { success: false, error: `Insufficient stock. Available: ${product.stock}` };
      }
      const updatedProducts = products.map(p =>
        p.id === movData.productId ? { ...p, stock: p.stock - movData.quantity } : p
      );
      updateProducts(updatedProducts);
    } else {
      const updatedProducts = products.map(p =>
        p.id === movData.productId ? { ...p, stock: p.stock + movData.quantity } : p
      );
      updateProducts(updatedProducts);
    }

    const movement = {
      id: `mov-${Date.now()}`,
      type: movData.type,
      productId: movData.productId,
      productName: product.name,
      quantity: movData.quantity,
      unitPrice: movData.type === 'sale' ? product.price : product.cost,
      unitCost: product.cost,
      total: movData.type === 'sale' ? product.price * movData.quantity : product.cost * movData.quantity,
      profit: movData.type === 'sale' ? (product.price - product.cost) * movData.quantity : 0,
      note: movData.note || '',
      date: new Date().toISOString(),
    };

    const updatedMovements = [movement, ...movements];
    updateMovements(updatedMovements);
    return { success: true, movement };
  }, [products, movements, updateProducts, updateMovements]);

  return (
    <AppContext.Provider value={{
      products, movements, lang, setLang,
      darkMode, setDarkMode,
      activeTab, setActiveTab,
      sidebarOpen, setSidebarOpen,
      addProduct, updateProduct, deleteProduct, adjustStock,
      registerMovement, handleRestore,
    }}>
      {children}
    </AppContext.Provider>
  );
}

export function useApp() {
  return useContext(AppContext);
}
