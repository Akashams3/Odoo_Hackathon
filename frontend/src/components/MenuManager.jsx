import React, { useState } from 'react';

export default function MenuManager({ menuItems, categories, onMenuUpdated, apiBaseUrl }) {
  const [activeTab, setActiveTab] = useState('items'); // 'items' or 'categories'
  
  // Forms & Modals
  const [isItemModalOpen, setIsItemModalOpen] = useState(false);
  const [editingItem, setEditingItem] = useState(null);
  
  // Menu Item Form State
  const [itemName, setItemName] = useState('');
  const [itemPrice, setItemPrice] = useState('');
  const [itemCategoryId, setItemCategoryId] = useState('');
  const [itemDescription, setItemDescription] = useState('');
  const [itemImageUrl, setItemImageUrl] = useState('');
  const [itemIsAvailable, setItemIsAvailable] = useState(true);

  // Category Form State
  const [categoryName, setCategoryName] = useState('');
  const [categoryColor, setCategoryColor] = useState('#D4A373');
  const [isSubmittingCat, setIsSubmittingCat] = useState(false);

  // Reset Item Form
  const openItemModal = (item = null) => {
    if (item) {
      setEditingItem(item);
      setItemName(item.name);
      setItemPrice(item.price);
      setItemCategoryId(item.category_id);
      setItemDescription(item.description || '');
      setItemImageUrl(item.image_url || '');
      setItemIsAvailable(item.is_available === 1 || item.is_available === true);
    } else {
      setEditingItem(null);
      setItemName('');
      setItemPrice('');
      setItemCategoryId(categories[0]?.id || '');
      setItemDescription('');
      setItemImageUrl('');
      setItemIsAvailable(true);
    }
    setIsItemModalOpen(true);
  };

  const handleItemSubmit = async (e) => {
    e.preventDefault();
    if (!itemName || !itemPrice || !itemCategoryId) {
      alert("Please fill in all required fields.");
      return;
    }

    const token = localStorage.getItem('token');
    const payload = {
      category_id: Number(itemCategoryId),
      name: itemName,
      description: itemDescription,
      price: parseFloat(itemPrice),
      image_url: itemImageUrl,
      is_available: itemIsAvailable
    };

    try {
      let url = `${apiBaseUrl}/menu`;
      let method = 'POST';

      if (editingItem) {
        url = `${apiBaseUrl}/menu/${editingItem.id}`;
        method = 'PUT';
      }

      const response = await fetch(url, {
        method,
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${token}`,
        },
        body: JSON.stringify(payload),
      });

      if (!response.ok) {
        throw new Error('Failed to save menu item');
      }

      setIsItemModalOpen(false);
      if (onMenuUpdated) {
        onMenuUpdated();
      }
    } catch (error) {
      console.error('Error saving item:', error);
      alert('Failed to save menu item. Check API connection.');
    }
  };

  const handleToggleAvailability = async (item) => {
    const updatedStatus = !(item.is_available === 1 || item.is_available === true);
    const payload = {
      category_id: item.category_id,
      name: item.name,
      description: item.description,
      price: parseFloat(item.price),
      image_url: item.image_url,
      is_available: updatedStatus
    };

    const token = localStorage.getItem('token');
    try {
      const response = await fetch(`${apiBaseUrl}/menu/${item.id}`, {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${token}`,
        },
        body: JSON.stringify(payload),
      });

      if (!response.ok) {
        throw new Error('Failed to toggle availability');
      }

      if (onMenuUpdated) {
        onMenuUpdated();
      }
    } catch (error) {
      console.error('Error toggling availability:', error);
    }
  };

  const handleDeleteItem = async (itemId) => {
    if (!confirm('Are you sure you want to delete this menu item?')) return;

    const token = localStorage.getItem('token');
    try {
      const response = await fetch(`${apiBaseUrl}/menu/${itemId}`, {
        method: 'DELETE',
        headers: { 'Authorization': `Bearer ${token}` },
      });

      if (!response.ok) {
        throw new Error('Failed to delete menu item');
      }

      const data = await response.json();
      alert(data.message || 'Menu item deleted.');
      
      if (onMenuUpdated) {
        onMenuUpdated();
      }
    } catch (error) {
      console.error('Error deleting item:', error);
      alert('Failed to delete item.');
    }
  };

  const handleCategorySubmit = async (e) => {
    e.preventDefault();
    if (!categoryName) return;

    setIsSubmittingCat(true);
    const token = localStorage.getItem('token');
    try {
      const response = await fetch(`${apiBaseUrl}/categories`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${token}`,
        },
        body: JSON.stringify({
          name: categoryName,
          color: categoryColor
        }),
      });

      if (!response.ok) {
        const errorData = await response.json();
        throw new Error(errorData.error || 'Failed to create category');
      }

      setCategoryName('');
      setCategoryColor('#D4A373');
      if (onMenuUpdated) {
        onMenuUpdated();
      }
    } catch (error) {
      console.error('Error creating category:', error);
      alert(error.message || 'Failed to create category.');
    } finally {
      setIsSubmittingCat(false);
    }
  };

  return (
    <div className="manager-container">
      {/* Sub tabs */}
      <ul className="manager-tabs">
        <li 
          className={`manager-tab ${activeTab === 'items' ? 'active' : ''}`}
          onClick={() => setActiveTab('items')}
        >
          🍔 Menu Items ({menuItems.length})
        </li>
        <li 
          className={`manager-tab ${activeTab === 'categories' ? 'active' : ''}`}
          onClick={() => setActiveTab('categories')}
        >
          📂 Categories ({categories.length})
        </li>
      </ul>

      {/* VIEW: Menu Items */}
      {activeTab === 'items' && (
        <div>
          <div className="manager-toolbar">
            <h3 style={{ fontFamily: 'Outfit', fontSize: '18px', fontWeight: '600' }}>Manage Food & Beverage Items</h3>
            <button 
              className="btn btn-primary" 
              style={{ flexGrow: 0, padding: '10px 20px' }}
              onClick={() => openItemModal()}
            >
              + Add Menu Item
            </button>
          </div>

          <div className="table-responsive">
            <table className="data-table">
              <thead>
                <tr>
                  <th>Item Name</th>
                  <th>Category</th>
                  <th>Price</th>
                  <th>Description</th>
                  <th>Available</th>
                  <th>Actions</th>
                </tr>
              </thead>
              <tbody>
                {menuItems.map(item => (
                  <tr key={item.id}>
                    <td>
                      <div style={{ fontWeight: '600', color: 'var(--primary-coffee-dark)' }}>{item.name}</div>
                    </td>
                    <td>
                      <span 
                        className="badge"
                        style={{ 
                          backgroundColor: `${item.category_color}15`, 
                          color: item.category_color,
                          border: `1px solid ${item.category_color}30`
                        }}
                      >
                        {item.category_name}
                      </span>
                    </td>
                    <td style={{ fontWeight: '600' }}>${Number(item.price).toFixed(2)}</td>
                    <td style={{ color: 'var(--text-secondary)', fontSize: '13px', maxWidth: '300px', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                      {item.description || '-'}
                    </td>
                    <td>
                      <label className="toggle-switch">
                        <input 
                          type="checkbox" 
                          checked={item.is_available === 1 || item.is_available === true}
                          onChange={() => handleToggleAvailability(item)}
                        />
                        <span className="toggle-slider"></span>
                      </label>
                    </td>
                    <td>
                      <div className="row-actions">
                        <button 
                          className="action-btn action-btn-edit"
                          onClick={() => openItemModal(item)}
                        >
                          Edit
                        </button>
                        <button 
                          className="action-btn action-btn-delete"
                          onClick={() => handleDeleteItem(item.id)}
                        >
                          Delete
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
                {menuItems.length === 0 && (
                  <tr>
                    <td colSpan="6" style={{ textAlign: 'center', padding: '30px', color: 'var(--text-muted)' }}>
                      No items registered in the database.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* VIEW: Categories */}
      {activeTab === 'categories' && (
        <div style={{ display: 'grid', gridTemplateColumns: '300px 1fr', gap: '30px' }}>
          {/* Add Category Form */}
          <form onSubmit={handleCategorySubmit} className="chart-card" style={{ gap: '16px', background: 'rgba(243, 235, 224, 0.4)' }}>
            <h4 style={{ fontFamily: 'Outfit', fontSize: '16px' }}>Create New Category</h4>
            
            <div className="form-group">
              <label>Category Name *</label>
              <input 
                type="text" 
                className="form-control"
                placeholder="e.g. Pastries"
                value={categoryName}
                onChange={(e) => setCategoryName(e.target.value)}
                required
              />
            </div>

            <div className="form-group">
              <label>Theme Color *</label>
              <div style={{ display: 'flex', gap: '12px', alignItems: 'center' }}>
                <input 
                  type="color" 
                  className="form-control"
                  style={{ width: '60px', height: '40px', padding: '2px', cursor: 'pointer' }}
                  value={categoryColor}
                  onChange={(e) => setCategoryColor(e.target.value)}
                  required
                />
                <span style={{ fontSize: '13px', color: 'var(--text-secondary)', fontFamily: 'monospace' }}>
                  {categoryColor.toUpperCase()}
                </span>
              </div>
            </div>

            <button 
              type="submit" 
              className="btn btn-primary"
              style={{ marginTop: '8px' }}
              disabled={isSubmittingCat || !categoryName}
            >
              {isSubmittingCat ? 'Creating...' : 'Create Category'}
            </button>
          </form>

          {/* Categories List Table */}
          <div>
            <h3 style={{ fontFamily: 'Outfit', fontSize: '18px', fontWeight: '600', marginBottom: '16px' }}>Registered Categories</h3>
            <div className="table-responsive">
              <table className="data-table">
                <thead>
                  <tr>
                    <th>Category Name</th>
                    <th>Theme Color</th>
                    <th>Hex Value</th>
                  </tr>
                </thead>
                <tbody>
                  {categories.map(cat => (
                    <tr key={cat.id}>
                      <td style={{ fontWeight: '600', color: 'var(--primary-coffee-dark)' }}>{cat.name}</td>
                      <td>
                        <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                          <span 
                            style={{ 
                              display: 'inline-block', 
                              width: '18px', 
                              height: '18px', 
                              borderRadius: '50%', 
                              backgroundColor: cat.color,
                              border: '1px solid rgba(0,0,0,0.1)'
                            }}
                          ></span>
                          <span style={{ fontSize: '13px', color: 'var(--text-secondary)' }}>Visual Preview</span>
                        </div>
                      </td>
                      <td style={{ fontFamily: 'monospace', fontWeight: '500' }}>{cat.color.toUpperCase()}</td>
                    </tr>
                  ))}
                  {categories.length === 0 && (
                    <tr>
                      <td colSpan="3" style={{ textAlign: 'center', padding: '30px', color: 'var(--text-muted)' }}>
                        No categories registered.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* Item Modal (Add/Edit) */}
      {isItemModalOpen && (
        <div className="modal-overlay">
          <div className="modal-content">
            <div className="modal-header">
              <h3>{editingItem ? 'Edit Menu Item' : 'Add Menu Item'}</h3>
              <button className="modal-close" onClick={() => setIsItemModalOpen(false)}>×</button>
            </div>
            <form onSubmit={handleItemSubmit}>
              <div className="modal-body">
                <div className="form-group">
                  <label>Item Name *</label>
                  <input 
                    type="text"
                    className="form-control"
                    placeholder="e.g. Latte Macchiato"
                    value={itemName}
                    onChange={(e) => setItemName(e.target.value)}
                    required
                  />
                </div>

                <div className="form-row">
                  <div className="form-group">
                    <label>Category *</label>
                    <select 
                      className="form-control"
                      value={itemCategoryId}
                      onChange={(e) => setItemCategoryId(e.target.value)}
                      required
                    >
                      {categories.map(cat => (
                        <option key={cat.id} value={cat.id}>{cat.name}</option>
                      ))}
                    </select>
                  </div>
                  <div className="form-group">
                    <label>Price ($) *</label>
                    <input 
                      type="number"
                      step="0.01"
                      className="form-control"
                      placeholder="0.00"
                      value={itemPrice}
                      onChange={(e) => setItemPrice(e.target.value)}
                      required
                    />
                  </div>
                </div>

                <div className="form-group">
                  <label>Description</label>
                  <textarea 
                    className="form-control"
                    rows="3"
                    placeholder="Describe ingredients or size..."
                    value={itemDescription}
                    onChange={(e) => setItemDescription(e.target.value)}
                  />
                </div>

                <div className="form-group" style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginTop: '4px' }}>
                  <label style={{ cursor: 'pointer' }}>Item Available for Sale</label>
                  <label className="toggle-switch">
                    <input 
                      type="checkbox" 
                      checked={itemIsAvailable}
                      onChange={(e) => setItemIsAvailable(e.target.checked)}
                    />
                    <span className="toggle-slider"></span>
                  </label>
                </div>
              </div>
              
              <div className="modal-footer">
                <button 
                  type="button" 
                  className="btn btn-secondary"
                  onClick={() => setIsItemModalOpen(false)}
                >
                  Cancel
                </button>
                <button 
                  type="submit" 
                  className="btn btn-primary"
                >
                  {editingItem ? 'Save Changes' : 'Add Item'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
