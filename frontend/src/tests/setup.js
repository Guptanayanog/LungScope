import '@testing-library/jest-dom';

class ResizeObserverMock {
  observe() {}
  unobserve() {}
  disconnect() {}
}

global.ResizeObserver = ResizeObserverMock;
global.URL.createObjectURL = global.URL.createObjectURL || (() => 'blob:mock-url');
global.URL.revokeObjectURL = global.URL.revokeObjectURL || (() => {});
