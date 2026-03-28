export interface PortData {
  id: string;
  type: 'input' | 'output';
}

export interface ConnectionData {
  id: string;
  sourceId: string;
  targetId: string;
  path: SVGPathElement;
}

export interface SplotOptions {
  validateConnection?: (source: PortData, target: PortData) => boolean;
  enableClickToSelect?: boolean;
  enableTearOff?: boolean;
}

export class Splot {
  private container: HTMLElement;
  private options: SplotOptions;
  private svg: SVGSVGElement;
  private ports = new Map<string, HTMLElement>();
  private portData = new Map<string, PortData>();
  private connections = new Map<string, ConnectionData>();
  private selectedConnectionId: string | null = null;
  
  private dragState: { sourceId: string; path: SVGPathElement } | null = null;
  private onPointerMove = (e: PointerEvent) => this.handlePointerMove(e);
  private onPointerUp = (e: PointerEvent) => this.handlePointerUp(e);

  constructor(container: HTMLElement, options: SplotOptions = {}) {
    this.container = container;
    this.options = options;
    
    // Create the SVG overlay
    this.svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
    
    // Apply bare-minimum functional styles for overlay behavior
    this.svg.style.position = 'absolute';
    this.svg.style.pointerEvents = 'none';
    this.svg.style.top = '0px';
    this.svg.style.left = '0px';
    this.svg.style.width = '100%';
    this.svg.style.height = '100%';
    
    // Inject into container
    this.container.appendChild(this.svg);

    // Click outside clears selection
    this.svg.addEventListener('click', () => {
      this.selectConnection(null);
    });

    // Global listener for deletion
    document.addEventListener('keydown', (e) => {
      if (this.options.enableClickToSelect !== false && (e.key === 'Delete' || e.key === 'Backspace')) {
        if (this.selectedConnectionId) {
           this.removeConnection(this.selectedConnectionId);
        }
      }
    });
  }

  registerPort(element: HTMLElement, data: PortData) {
    this.ports.set(data.id, element);
    this.portData.set(data.id, data);
    element.setAttribute('data-splot-id', data.id);

    const onDown = (e: PointerEvent) => this.handlePointerDown(e, data.id);
    element.addEventListener('pointerdown', onDown);

    return () => {
      this.ports.delete(data.id);
      this.portData.delete(data.id);
      element.removeAttribute('data-splot-id');
      element.removeEventListener('pointerdown', onDown);
    };
  }

  private handlePointerDown(e: PointerEvent, portId: string) {
    e.stopPropagation();
    
    let sourceId = portId;

    if (this.options.enableTearOff !== false) {
      const portData = this.portData.get(portId);
      if (portData && portData.type === 'input') {
         let existingConn = null;
         for (const conn of this.connections.values()) {
            if (conn.targetId === portId) {
               existingConn = conn;
               break;
            }
         }
         if (existingConn) {
            sourceId = existingConn.sourceId;
            this.removeConnection(existingConn.id);
         }
      }
    }

    const sourceEl = this.ports.get(sourceId);
    if (!sourceEl) {
      return;
    }
    
    // allow dragging by capturing pointer if supported
    if (sourceEl.setPointerCapture) {
      sourceEl.setPointerCapture(e.pointerId);
    }

    const path = document.createElementNS('http://www.w3.org/2000/svg', 'path');
    path.classList.add('splot-drag-line');
    path.style.pointerEvents = 'none';
    this.svg.appendChild(path);

    this.dragState = { sourceId, path };
    this.updateDragPath(e.clientX, e.clientY);

    document.addEventListener('pointermove', this.onPointerMove);
    document.addEventListener('pointerup', this.onPointerUp);
  }

  private handlePointerMove(e: PointerEvent) {
    if (!this.dragState) {
      return;
    }
    this.updateDragPath(e.clientX, e.clientY);
  }

  private handlePointerUp(e: PointerEvent) {
    if (!this.dragState) {
      return;
    }

    document.removeEventListener('pointermove', this.onPointerMove);
    document.removeEventListener('pointerup', this.onPointerUp);
    
    const sourceEl = this.ports.get(this.dragState.sourceId);
    if (sourceEl && sourceEl.releasePointerCapture) {
      // It's possible the element was removed, try/catch or just checking if method exists is safe
      try { sourceEl.releasePointerCapture(e.pointerId); } catch {}
    }

    this.dragState.path.remove();

    const targetNode = document.elementFromPoint(e.clientX, e.clientY) as HTMLElement | null;
    const portEl = targetNode?.closest ? targetNode.closest('[data-splot-id]') : targetNode;
    const targetId = portEl?.getAttribute('data-splot-id');

    if (targetId && targetId !== this.dragState.sourceId) {
      let isValid = true;
      if (this.options.validateConnection) {
        const sData = this.portData.get(this.dragState.sourceId);
        const tData = this.portData.get(targetId);
        if (sData && tData) {
          isValid = this.options.validateConnection(sData, tData);
        }
      }

      if (isValid) {
        this.addConnection(this.dragState.sourceId, targetId);
      }
    }

    this.dragState = null;
  }

  private updateDragPath(clientX: number, clientY: number) {
    if (!this.dragState) {
      return;
    }
    
    const sourceEl = this.ports.get(this.dragState.sourceId);
    if (!sourceEl) {
      return;
    }

    const containerRect = this.container.getBoundingClientRect();
    const sourceRect = sourceEl.getBoundingClientRect();

    const startX = sourceRect.x - containerRect.x + sourceRect.width / 2;
    const startY = sourceRect.y - containerRect.y + sourceRect.height / 2;
    
    const endX = clientX - containerRect.x;
    const endY = clientY - containerRect.y;

    const distance = Math.abs(endX - startX);
    const cp1x = startX + distance * 0.5;
    const cp1y = startY;
    const cp2x = endX - distance * 0.5;
    const cp2y = endY;

    this.dragState.path.setAttribute('d', `M ${startX} ${startY} C ${cp1x} ${cp1y}, ${cp2x} ${cp2y}, ${endX} ${endY}`);
  }

  addConnection(sourceId: string, targetId: string): string | null {
    const sourceEl = this.ports.get(sourceId);
    const targetEl = this.ports.get(targetId);
    
    if (!sourceEl || !targetEl) {
      return null;
    }

    const sourceRect = sourceEl.getBoundingClientRect();
    const targetRect = targetEl.getBoundingClientRect();
    const containerRect = this.container.getBoundingClientRect();

    const startX = sourceRect.x - containerRect.x + sourceRect.width / 2;
    const startY = sourceRect.y - containerRect.y + sourceRect.height / 2;
    
    const endX = targetRect.x - containerRect.x + targetRect.width / 2;
    const endY = targetRect.y - containerRect.y + targetRect.height / 2;

    const path = document.createElementNS('http://www.w3.org/2000/svg', 'path');
    
    const distance = Math.abs(endX - startX);
    const cp1x = startX + distance * 0.5;
    const cp1y = startY;
    const cp2x = endX - distance * 0.5;
    const cp2y = endY;

    path.setAttribute('d', `M ${startX} ${startY} C ${cp1x} ${cp1y}, ${cp2x} ${cp2y}, ${endX} ${endY}`);
    path.classList.add('splot-connection');
    
    const id = `conn_${Math.random().toString(36).substr(2, 9)}`;

    if (this.options.enableClickToSelect !== false) {
      path.addEventListener('click', (e) => {
        e.stopPropagation();
        this.selectConnection(id);
      });
    }
    
    this.svg.appendChild(path);

    this.connections.set(id, { id, sourceId, targetId, path });
    return id;
  }

  private selectConnection(id: string | null) {
    this.selectedConnectionId = id;
    this.connections.forEach(conn => {
      if (conn.id === id) {
        conn.path.classList.add('splot-connection--active');
      } else {
        conn.path.classList.remove('splot-connection--active');
      }
    });
  }

  removeConnection(id: string | null) {
    if (!id) {
      return;
    }
    const conn = this.connections.get(id);
    if (conn) {
      conn.path.remove();
      this.connections.delete(id);
      if (this.selectedConnectionId === id) {
        this.selectedConnectionId = null;
      }
    }
  }

  update() {
    this.connections.forEach(conn => {
      const sourceEl = this.ports.get(conn.sourceId);
      const targetEl = this.ports.get(conn.targetId);
      if (!sourceEl || !targetEl) {
        return;
      }

      const sourceRect = sourceEl.getBoundingClientRect();
      const targetRect = targetEl.getBoundingClientRect();
      const containerRect = this.container.getBoundingClientRect();

      const startX = sourceRect.x - containerRect.x + sourceRect.width / 2;
      const startY = sourceRect.y - containerRect.y + sourceRect.height / 2;
      
      const endX = targetRect.x - containerRect.x + targetRect.width / 2;
      const endY = targetRect.y - containerRect.y + targetRect.height / 2;

      const distance = Math.abs(endX - startX);
      const cp1x = startX + distance * 0.5;
      const cp1y = startY;
      const cp2x = endX - distance * 0.5;
      const cp2y = endY;

      conn.path.setAttribute('d', `M ${startX} ${startY} C ${cp1x} ${cp1y}, ${cp2x} ${cp2y}, ${endX} ${endY}`);
    });
  }
}
