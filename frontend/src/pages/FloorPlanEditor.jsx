import React, { useState, useEffect, useRef, useCallback } from 'react';

export default function FloorPlanEditor({ apiBaseUrl }) {
  const [floors, setFloors] = useState([]);
  const [selectedFloor, setSelectedFloor] = useState(null);
  const [tables, setTables] = useState([]);
  const [selectedTableId, setSelectedTableId] = useState(null);
  
  // Drag state
  const [isDragging, setIsDragging] = useState(false);
  const [dragOffset, setDragOffset] = useState({ x: 0, y: 0 });
  const canvasRef = useRef(null);

  // Status
  const [isSaving, setIsSaving] = useState(false);
  const [message, setMessage] = useState(null);

  useEffect(() => {
    fetchFloors();
  }, [apiBaseUrl]);

  const fetchFloors = async () => {
    try {
      const response = await fetch(`${apiBaseUrl}/floors`, {
        headers: { 'Authorization': `Bearer ${localStorage.getItem('token')}` }
      });
      if (response.ok) {
        const data = await response.json();
        setFloors(data);
        if (data.length > 0) {
          selectFloor(data[0]);
        }
      }
    } catch (err) {
      console.error(err);
      setMessage({ type: 'error', text: 'Failed to load floors' });
    }
  };

  const selectFloor = async (floor) => {
    setSelectedFloor(floor);
    setSelectedTableId(null);
    try {
      const response = await fetch(`${apiBaseUrl}/floors/${floor.id}/tables`, {
        headers: { 'Authorization': `Bearer ${localStorage.getItem('token')}` }
      });
      if (response.ok) {
        // Need to convert camelCase to snake_case mapping for frontend if required, 
        // but let's stick to the DTO naming. Our Spring backend default is likely camelCase unless configured otherwise.
        // Let's make sure we handle the fields correctly.
        const data = await response.json();
        // ensure all tables have local temporary IDs if they don't have db IDs
        setTables(data.map(t => ({
          ...t,
          localId: t.id ? t.id.toString() : Math.random().toString(36).substr(2, 9)
        })));
      }
    } catch (err) {
      console.error(err);
      setMessage({ type: 'error', text: 'Failed to load tables' });
    }
  };

  const addFloor = async () => {
    const floorName = prompt("Enter floor name (e.g., Main Hall):");
    if (!floorName) return;
    const floorLevel = prompt("Enter floor level (e.g., 1):", "1");

    try {
      const response = await fetch(`${apiBaseUrl}/floors`, {
        method: 'POST',
        headers: { 
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${localStorage.getItem('token')}` 
        },
        body: JSON.stringify({ name: floorName, level: parseInt(floorLevel) || 1 })
      });
      if (response.ok) {
        const newFloor = await response.json();
        setFloors([...floors, newFloor]);
        selectFloor(newFloor);
        setMessage({ type: 'success', text: 'Floor added successfully!' });
        setTimeout(() => setMessage(null), 3000);
      }
    } catch (err) {
      console.error(err);
      setMessage({ type: 'error', text: 'Failed to add floor' });
    }
  };

  const addTable = () => {
    if (!selectedFloor) return;
    const newTable = {
      localId: `new-${Math.random().toString(36).substr(2, 9)}`,
      id: null,
      floorId: selectedFloor.id,
      tableNumber: `T${tables.length + 1}`,
      capacity: 4,
      status: 'available',
      xPos: 50,
      yPos: 50,
      shape: 'rectangle'
    };
    setTables([...tables, newTable]);
    setSelectedTableId(newTable.localId);
  };

  const saveLayout = async () => {
    if (!selectedFloor) return;
    setIsSaving(true);
    setMessage(null);
    try {
      const payload = tables.map(t => ({
        id: t.id,
        floorId: t.floorId,
        tableNumber: t.tableNumber,
        capacity: Number(t.capacity),
        status: t.status,
        xPos: Number(t.xPos),
        yPos: Number(t.yPos),
        shape: t.shape
      }));

      const response = await fetch(`${apiBaseUrl}/floors/${selectedFloor.id}/tables/batch`, {
        method: 'POST',
        headers: { 
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${localStorage.getItem('token')}`
        },
        body: JSON.stringify(payload)
      });
      
      if (response.ok) {
        setMessage({ type: 'success', text: 'Layout saved successfully!' });
        // Refresh to get real IDs for new tables
        selectFloor(selectedFloor);
        setTimeout(() => setMessage(null), 3000);
      } else {
        throw new Error('Failed to save layout');
      }
    } catch (err) {
      console.error(err);
      setMessage({ type: 'error', text: 'Error saving layout. Please try again.' });
    } finally {
      setIsSaving(false);
    }
  };

  const deleteSelectedTable = () => {
    if (!selectedTableId) return;
    if (confirm('Are you sure you want to delete this table?')) {
      setTables(tables.filter(t => t.localId !== selectedTableId));
      setSelectedTableId(null);
    }
  };

  const updateSelectedTable = useCallback((field, value) => {
    setTables(prev => prev.map(t => 
      t.localId === selectedTableId ? { ...t, [field]: value } : t
    ));
  }, [selectedTableId]);

  const updateMultipleTableFields = useCallback((fields) => {
    setTables(prev => prev.map(t => 
      t.localId === selectedTableId ? { ...t, ...fields } : t
    ));
  }, [selectedTableId]);

  // --- Drag and Drop Logic ---
  const handlePointerDown = (e, localId) => {
    // Only left click
    if (e.button !== 0) return;
    e.stopPropagation();
    
    setSelectedTableId(localId);
    const table = tables.find(t => t.localId === localId);
    
    if (canvasRef.current && table) {
      const canvasRect = canvasRef.current.getBoundingClientRect();
      // Calculate offset of mouse relative to the top-left of the table
      const offsetX = e.clientX - canvasRect.left - table.xPos;
      const offsetY = e.clientY - canvasRect.top - table.yPos;
      
      setDragOffset({ x: offsetX, y: offsetY });
      setIsDragging(true);
    }
  };

  const handlePointerMove = useCallback((e) => {
    if (!isDragging || !selectedTableId || !canvasRef.current) return;
    
    const canvasRect = canvasRef.current.getBoundingClientRect();
    
    // Calculate new position
    let newX = e.clientX - canvasRect.left - dragOffset.x;
    let newY = e.clientY - canvasRect.top - dragOffset.y;
    
    // Bounds checking
    newX = Math.max(0, newX);
    newY = Math.max(0, newY);
    
    updateMultipleTableFields({ xPos: newX, yPos: newY });
  }, [isDragging, selectedTableId, dragOffset, updateMultipleTableFields]);

  const handlePointerUp = useCallback(() => {
    setIsDragging(false);
  }, []);

  useEffect(() => {
    if (isDragging) {
      window.addEventListener('pointermove', handlePointerMove);
      window.addEventListener('pointerup', handlePointerUp);
    } else {
      window.removeEventListener('pointermove', handlePointerMove);
      window.removeEventListener('pointerup', handlePointerUp);
    }
    return () => {
      window.removeEventListener('pointermove', handlePointerMove);
      window.removeEventListener('pointerup', handlePointerUp);
    };
  }, [isDragging, handlePointerMove, handlePointerUp]);


  const selectedTable = tables.find(t => t.localId === selectedTableId);

  return (
    <div className="floor-plan-container">
      
      {/* Main Canvas Area */}
      <div className="floor-plan-main">
        {/* Header */}
        <div className="floor-plan-header">
          <div className="floor-plan-tabs">
            {floors.map(f => (
              <button 
                key={f.id} 
                className={`floor-tab ${selectedFloor?.id === f.id ? 'active' : ''}`}
                onClick={() => selectFloor(f)}
              >
                {f.name} (L{f.level})
              </button>
            ))}
            <button 
                className="floor-tab"
                onClick={addFloor}
                style={{ borderStyle: 'dashed' }}
            >
              + Add Floor
            </button>
          </div>
          
          <div style={{ display: 'flex', gap: '12px', alignItems: 'center' }}>
            {message && (
              <span style={{ fontSize: '13px', fontWeight: '600', color: message.type === 'error' ? 'var(--danger-red)' : 'var(--color-ready)' }}>
                {message.text}
              </span>
            )}
            <button className="btn btn-secondary" onClick={addTable} style={{ padding: '8px 16px' }}>
              + Add Table
            </button>
            <button 
              className="btn btn-primary" 
              onClick={saveLayout} 
              style={{ padding: '8px 16px' }}
              disabled={isSaving}
            >
              {isSaving ? 'Saving...' : '💾 Save Layout'}
            </button>
          </div>
        </div>

        {/* Canvas */}
        <div className="floor-canvas-container" onClick={() => setSelectedTableId(null)}>
          <div className="floor-canvas" ref={canvasRef}>
            {selectedFloor && tables.map((table) => (
              <div
                key={table.localId}
                className={`table-element table-shape-${table.shape} status-${table.status} ${selectedTableId === table.localId ? 'selected' : ''}`}
                style={{
                  left: `${table.xPos}px`,
                  top: `${table.yPos}px`,
                }}
                onPointerDown={(e) => handlePointerDown(e, table.localId)}
                onClick={(e) => e.stopPropagation()}
              >
                <span className="table-number">{table.tableNumber}</span>
                <span className="table-capacity">Seats: {table.capacity}</span>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Properties Sidebar */}
      <div className="properties-sidebar">
        <div className="properties-header">
          <h3>Table Properties</h3>
        </div>
        
        {selectedTable ? (
          <>
            <div className="properties-body">
              <div className="property-group">
                <label>Table Number / Name</label>
                <input 
                  type="text" 
                  value={selectedTable.tableNumber || ''} 
                  onChange={(e) => updateSelectedTable('tableNumber', e.target.value)}
                />
              </div>
              
              <div className="property-group">
                <label>Capacity (Seats)</label>
                <input 
                  type="number" 
                  min="1"
                  max="20"
                  value={selectedTable.capacity || 4} 
                  onChange={(e) => updateSelectedTable('capacity', parseInt(e.target.value) || 1)}
                />
              </div>

              <div className="property-group">
                <label>Shape</label>
                <select 
                  value={selectedTable.shape || 'rectangle'} 
                  onChange={(e) => updateSelectedTable('shape', e.target.value)}
                >
                  <option value="rectangle">Rectangle</option>
                  <option value="circle">Circle</option>
                </select>
              </div>

              <div className="property-group">
                <label>Status (Default)</label>
                <select 
                  value={selectedTable.status || 'available'} 
                  onChange={(e) => updateSelectedTable('status', e.target.value)}
                >
                  <option value="available">Available</option>
                  <option value="reserved">Reserved</option>
                  <option value="occupied">Occupied</option>
                </select>
              </div>
              
              <div className="property-group">
                <label>Position</label>
                <div style={{ display: 'flex', gap: '10px' }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '5px' }}>
                    <span style={{ fontSize: '12px', color: 'var(--text-muted)' }}>X:</span>
                    <input type="number" value={Math.round(selectedTable.xPos)} readOnly style={{ background: 'var(--bg-cream-dark)', color: 'var(--text-secondary)' }} />
                  </div>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '5px' }}>
                    <span style={{ fontSize: '12px', color: 'var(--text-muted)' }}>Y:</span>
                    <input type="number" value={Math.round(selectedTable.yPos)} readOnly style={{ background: 'var(--bg-cream-dark)', color: 'var(--text-secondary)' }} />
                  </div>
                </div>
              </div>
            </div>
            <div className="properties-footer">
              <button 
                className="btn btn-secondary" 
                style={{ borderColor: 'var(--danger-red)', color: 'var(--danger-red)', background: 'transparent' }}
                onClick={deleteSelectedTable}
              >
                Delete Table
              </button>
            </div>
          </>
        ) : (
          <div style={{ flex: 1, display: 'flex', alignItems: 'center', justifyContent: 'center', padding: '40px', textAlign: 'center', color: 'var(--text-muted)' }}>
            <p>Select a table on the floor plan to edit its properties, or click '+ Add Table' to create a new one.</p>
          </div>
        )}
      </div>

    </div>
  );
}
