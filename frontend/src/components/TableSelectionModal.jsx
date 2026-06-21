import React, { useState, useEffect } from 'react';

export default function TableSelectionModal({ apiBaseUrl, onClose, onSelectTable }) {
  const [floors, setFloors] = useState([]);
  const [selectedFloor, setSelectedFloor] = useState(null);
  const [tables, setTables] = useState([]);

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
    }
  };

  const selectFloor = async (floor) => {
    setSelectedFloor(floor);
    try {
      const response = await fetch(`${apiBaseUrl}/floors/${floor.id}/tables`, {
        headers: { 'Authorization': `Bearer ${localStorage.getItem('token')}` }
      });
      if (response.ok) {
        setTables(await response.json());
      }
    } catch (err) {
      console.error(err);
    }
  };

  return (
    <div className="modal-overlay" style={{ zIndex: 1100 }}>
      <div className="modal-content" style={{ maxWidth: '800px', height: '80vh', display: 'flex', flexDirection: 'column' }}>
        <div className="modal-header">
          <h3>Select a Table for Dine-In</h3>
          <button className="modal-close" onClick={onClose}>×</button>
        </div>
        
        <div className="modal-body" style={{ flex: 1, padding: 0, display: 'flex', flexDirection: 'column', overflow: 'hidden' }}>
          <div className="floor-plan-header" style={{ padding: '10px 20px', background: 'var(--bg-cream-dark)' }}>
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
            </div>
            <div style={{ fontSize: '13px', color: 'var(--text-muted)' }}>
              Click on an available (green) table to assign the order.
            </div>
          </div>

          <div className="floor-canvas-container" style={{ flex: 1, position: 'relative', overflow: 'auto', background: '#FAFAFA' }}>
            <div className="floor-canvas" style={{ position: 'absolute', width: '2000px', height: '2000px' }}>
              {selectedFloor && tables.map((table) => {
                const isAvailable = table.status === 'available';
                return (
                  <div
                    key={table.id}
                    className={`table-element table-shape-${table.shape} status-${table.status}`}
                    style={{
                      left: `${table.xPos}px`,
                      top: `${table.yPos}px`,
                      cursor: isAvailable ? 'pointer' : 'not-allowed',
                      opacity: isAvailable ? 1 : 0.6
                    }}
                    onClick={() => {
                      if (isAvailable) {
                        onSelectTable(table.tableNumber);
                      }
                    }}
                  >
                    <span className="table-number">{table.tableNumber}</span>
                    <span className="table-capacity">Seats: {table.capacity}</span>
                    <span style={{ fontSize: '10px', marginTop: '2px', fontWeight: 'bold', textTransform: 'uppercase' }}>
                      {table.status}
                    </span>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
