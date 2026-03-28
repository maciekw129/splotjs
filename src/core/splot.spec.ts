import { describe, it, expect, beforeEach, afterEach } from 'vitest'
import { Splot } from './splot'

describe('Splot Initialization', () => {
  let container: HTMLDivElement

  beforeEach(() => {
    container = document.createElement('div')
    document.body.appendChild(container) // important for bounds calculation later
  })

  afterEach(() => {
    container.remove()
  })

  it('injects an SVG overlay into the container on initialization', () => {
    new Splot(container)

    const svg = container.querySelector('svg')
    expect(svg).not.toBeNull()

    // Test the absolute overlay styles
    expect(svg?.style.position).toBe('absolute')
    expect(svg?.style.pointerEvents).toBe('none')
    expect(svg?.style.top).toBe('0px')
    expect(svg?.style.left).toBe('0px')
    expect(svg?.style.width).toBe('100%')
    expect(svg?.style.height).toBe('100%')
  })
})

describe('Programmatic Connections', () => {
  let container: HTMLDivElement
  let splot: Splot
  let portA: HTMLDivElement
  let portB: HTMLDivElement

  beforeEach(() => {
    container = document.createElement('div')
    document.body.appendChild(container)

    // Mock getBoundingClientRect because jsdom doesn't do layout natively
    portA = document.createElement('div')
    portA.getBoundingClientRect = () =>
      ({
        x: 10,
        y: 10,
        width: 20,
        height: 20,
        top: 10,
        left: 10,
        bottom: 30,
        right: 30,
        toJSON: () => {},
      }) as DOMRect
    container.appendChild(portA)

    portB = document.createElement('div')
    portB.getBoundingClientRect = () =>
      ({
        x: 100,
        y: 100,
        width: 20,
        height: 20,
        top: 100,
        left: 100,
        bottom: 120,
        right: 120,
        toJSON: () => {},
      }) as DOMRect
    container.appendChild(portB)

    container.getBoundingClientRect = () =>
      ({
        x: 0,
        y: 0,
        width: 500,
        height: 500,
        top: 0,
        left: 0,
        bottom: 500,
        right: 500,
        toJSON: () => {},
      }) as DOMRect

    splot = new Splot(container)
  })

  afterEach(() => {
    container.remove()
  })

  it('draws an SVG path when addConnection is called with registered ports', () => {
    splot.registerPort(portA, { id: 'portA', type: 'output' })
    splot.registerPort(portB, { id: 'portB', type: 'input' })

    splot.addConnection('portA', 'portB')

    const svg = container.querySelector('svg')
    const path = svg?.querySelector('path')

    expect(path).not.toBeNull()
    expect(path?.getAttribute('d')).toBeTruthy()

    // We expect the line to start from the center of portA and end at the center of portB
    // Center of portA = (10 + 20/2, 10 + 20/2) = (20, 20)
    // Center of portB = (100 + 20/2, 100 + 20/2) = (110, 110)
    const d = path?.getAttribute('d')
    expect(d).toContain('M 20 20') // Starting point
    expect(d).toContain('110 110') // Ending point
  })

  it('removes the SVG path when removeConnection is called', () => {
    splot.registerPort(portA, { id: 'portA', type: 'output' })
    splot.registerPort(portB, { id: 'portB', type: 'input' })

    const connId = splot.addConnection('portA', 'portB')

    // Validate it's there
    let path = container.querySelector('svg > path')
    expect(path).not.toBeNull()

    // Remove it
    splot.removeConnection(connId)

    // Validate it's gone
    path = container.querySelector('svg > path')
    expect(path).toBeNull()
  })
})

describe('Drag & Drop Connection Creation', () => {
  let container: HTMLDivElement
  let splot: Splot
  let portOut: HTMLDivElement
  let portIn: HTMLDivElement

  beforeEach(() => {
    container = document.createElement('div')
    document.body.appendChild(container)

    portOut = document.createElement('div')
    portOut.getBoundingClientRect = () =>
      ({
        x: 10,
        y: 10,
        width: 20,
        height: 20,
        top: 10,
        left: 10,
        bottom: 30,
        right: 30,
        toJSON: () => {},
      }) as DOMRect
    container.appendChild(portOut)

    portIn = document.createElement('div')
    portIn.getBoundingClientRect = () =>
      ({
        x: 100,
        y: 100,
        width: 20,
        height: 20,
        top: 100,
        left: 100,
        bottom: 120,
        right: 120,
        toJSON: () => {},
      }) as DOMRect
    container.appendChild(portIn)

    // Mock elementFromPoint for the jsdom environment to return portIn when hovered
    document.elementFromPoint = (x, y) => {
      if (x === 110 && y === 110) {
        return portIn
      }
      return container
    }

    container.getBoundingClientRect = () =>
      ({
        x: 0,
        y: 0,
        width: 500,
        height: 500,
        top: 0,
        left: 0,
        bottom: 500,
        right: 500,
        toJSON: () => {},
      }) as DOMRect

    // Provide a mocked setPointerCapture to elements, jsdom lacks it
    portOut.setPointerCapture = () => {}
    portOut.releasePointerCapture = () => {}

    splot = new Splot(container)
    splot.registerPort(portOut, { id: 'out1', type: 'output' })
    splot.registerPort(portIn, { id: 'in1', type: 'input' })
  })

  afterEach(() => {
    container.remove()
  })

  it('creates a connection when dragging from an output port to an input port', () => {
    // Start drag on portOut
    portOut.dispatchEvent(
      new PointerEvent('pointerdown', {
        clientX: 20,
        clientY: 20,
        bubbles: true,
      })
    )

    // Move to empty space
    document.dispatchEvent(
      new PointerEvent('pointermove', {
        clientX: 50,
        clientY: 50,
        bubbles: true,
      })
    )

    // Move into portIn
    document.dispatchEvent(
      new PointerEvent('pointermove', {
        clientX: 110,
        clientY: 110,
        bubbles: true,
      })
    )

    // Drop
    document.dispatchEvent(
      new PointerEvent('pointerup', {
        clientX: 110,
        clientY: 110,
        bubbles: true,
      })
    )

    // Result should be a permanent connection path created
    const svg = container.querySelector('svg')
    const path = svg?.querySelector('path')

    expect(path).not.toBeNull()
    const d = path?.getAttribute('d')
    expect(d).toContain('M 20 20')
    expect(d).toContain('110 110')
  })

  it('does not create a connection if validateConnection returns false', () => {
    container.innerHTML = ''

    const splot2 = new Splot(container, {
      validateConnection: (source, target) => {
        return source.type !== target.type // Prevent output to output
      },
    })

    const out1 = document.createElement('div')
    out1.getBoundingClientRect = () =>
      ({
        x: 10,
        y: 10,
        width: 20,
        height: 20,
        top: 10,
        left: 10,
        bottom: 30,
        right: 30,
        toJSON: () => {},
      }) as DOMRect
    container.appendChild(out1)

    const out2 = document.createElement('div')
    out2.getBoundingClientRect = () =>
      ({
        x: 100,
        y: 100,
        width: 20,
        height: 20,
        top: 100,
        left: 100,
        bottom: 120,
        right: 120,
        toJSON: () => {},
      }) as DOMRect
    container.appendChild(out2)

    splot2.registerPort(out1, { id: 'out1', type: 'output' })
    splot2.registerPort(out2, { id: 'out2', type: 'output' })

    document.elementFromPoint = (x, y) => {
      if (x === 110 && y === 110) {
        return out2
      }
      return container
    }

    out1.dispatchEvent(
      new PointerEvent('pointerdown', {
        clientX: 20,
        clientY: 20,
        bubbles: true,
      })
    )
    document.dispatchEvent(
      new PointerEvent('pointermove', {
        clientX: 110,
        clientY: 110,
        bubbles: true,
      })
    )
    document.dispatchEvent(
      new PointerEvent('pointerup', {
        clientX: 110,
        clientY: 110,
        bubbles: true,
      })
    )

    const svg = container.querySelector('svg')
    const path = svg?.querySelector('path')

    expect(path).toBeNull()
  })
})

describe('Interactive Connection Removal', () => {
  let container: HTMLDivElement
  let splot: Splot
  let out1: HTMLDivElement
  let in1: HTMLDivElement

  beforeEach(() => {
    container = document.createElement('div')
    document.body.appendChild(container)

    out1 = document.createElement('div')
    out1.getBoundingClientRect = () =>
      ({
        x: 10,
        y: 10,
        width: 20,
        height: 20,
        top: 10,
        left: 10,
        bottom: 30,
        right: 30,
        toJSON: () => {},
      }) as DOMRect
    container.appendChild(out1)

    in1 = document.createElement('div')
    in1.getBoundingClientRect = () =>
      ({
        x: 100,
        y: 100,
        width: 20,
        height: 20,
        top: 100,
        left: 100,
        bottom: 120,
        right: 120,
        toJSON: () => {},
      }) as DOMRect
    container.appendChild(in1)

    splot = new Splot(container)
    splot.registerPort(out1, { id: 'out1', type: 'output' })
    splot.registerPort(in1, { id: 'in1', type: 'input' })
    splot.addConnection('out1', 'in1')
  })

  afterEach(() => {
    container.remove()
  })

  it('selects a connection on click and removes it on Delete key', () => {
    const svg = container.querySelector('svg')
    const path = svg?.querySelector('path')

    expect(path).not.toBeNull()

    // Click path
    path?.dispatchEvent(new MouseEvent('click', { bubbles: true }))
    expect(path?.classList.contains('splot-connection--active')).toBe(true)

    // Press Delete
    document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Delete' }))

    // Path should be removed
    expect(container.querySelector('svg > path')).toBeNull()
  })

  it('tears off connection when dragging from target port', () => {
    // Provide a mocked setPointerCapture
    in1.setPointerCapture = () => {}
    in1.releasePointerCapture = () => {}

    // Pointer down on input port
    in1.dispatchEvent(
      new PointerEvent('pointerdown', {
        clientX: 110,
        clientY: 110,
        bubbles: true,
      })
    )

    // Move to empty space
    document.dispatchEvent(
      new PointerEvent('pointermove', {
        clientX: 50,
        clientY: 50,
        bubbles: true,
      })
    )

    // Drop in empty space
    document.dispatchEvent(
      new PointerEvent('pointerup', { clientX: 50, clientY: 50, bubbles: true })
    )

    // Connection should be removed since we dragged it off and didn't drop it on a valid port
    expect(container.querySelector('svg > path')).toBeNull()
  })
})
