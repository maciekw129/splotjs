import '../core/index.css';
import { Splot } from '../core/splot';

document.querySelector<HTMLDivElement>('#app')!.innerHTML = `
  <div style="padding: 20px; position: relative; height: 100vh; overflow: hidden;" id="splot-container">
    <h1>SplotJS Demo</h1>
    <p>Drag from the Output blocks to the Input block.</p>
    
    <div id="node1" style="position: absolute; top: 100px; left: 100px; width: 100px; height: 100px; background: #eee; border: 1px solid #ccc; border-radius: 8px; cursor: move; display: flex; align-items: center; justify-content: center;">
      Source 1
      <div id="out1" style="position: absolute; right: -10px; width: 20px; height: 20px; background: #4a90e2; border-radius: 50%; cursor: crosshair;"></div>
    </div>

    <div id="node2" style="position: absolute; top: 300px; left: 100px; width: 100px; height: 100px; background: #eee; border: 1px solid #ccc; border-radius: 8px; cursor: move; display: flex; align-items: center; justify-content: center;">
      Source 2
      <div id="out2" style="position: absolute; right: -10px; width: 20px; height: 20px; background: #4a90e2; border-radius: 50%; cursor: crosshair;"></div>
    </div>

    <div id="node3" style="position: absolute; top: 200px; left: 500px; width: 150px; height: 150px; background: #eee; border: 1px solid #ccc; border-radius: 8px; cursor: move; display: flex; align-items: center; justify-content: center;">
      Target
      <div id="in1" style="position: absolute; left: -10px; width: 20px; height: 20px; background: #27ae60; border-radius: 50%;"></div>
    </div>
  </div>
`

const container = document.getElementById('splot-container')!;
const splot = new Splot(container, {
  validateConnection: (source, target) => {
    // Only allow output -> input connections
    return source.type === 'output' && target.type === 'input';
  }
});

// Register ports
splot.registerPort(document.getElementById('out1')!, { id: 'out-1', type: 'output' });
splot.registerPort(document.getElementById('out2')!, { id: 'out-2', type: 'output' });
splot.registerPort(document.getElementById('in1')!, { id: 'in-1', type: 'input' });

// Add one programmatic connection to start
splot.addConnection('out-1', 'in-1');

// Quick vanilla JS drag logic to demonstrate splot.update()
let draggedNode: HTMLElement | null = null;
let offset = { x: 0, y: 0 };

document.addEventListener('mousedown', (e) => {
  const target = e.target as HTMLElement;
  if (target.id.startsWith('node')) {
    draggedNode = target;
    const rect = draggedNode.getBoundingClientRect();
    offset = { x: e.clientX - rect.left, y: e.clientY - rect.top };
  }
});

document.addEventListener('mousemove', (e) => {
  if (draggedNode) {
    draggedNode.style.left = `${e.clientX - offset.x}px`;
    draggedNode.style.top = `${e.clientY - offset.y}px`;
    splot.update(); // Synchronize connections
  }
});

document.addEventListener('mouseup', () => {
  draggedNode = null;
});
