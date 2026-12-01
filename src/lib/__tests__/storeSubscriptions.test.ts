import { expect, it, jest } from '@jest/globals';
import { useSyncExternalStore } from 'react';
import { createStore } from '@/lib/store';

jest.mock('react', () => ({ useSyncExternalStore: jest.fn() }));

it('provides snapshots and notifies subscribers until they unsubscribe', () => {
  const store = createStore(10);
  const hook = jest.mocked(useSyncExternalStore);
  store.useValue();
  const [subscribe, snapshot, serverSnapshot] = hook.mock.calls[0];
  expect(snapshot()).toBe(10);
  expect(serverSnapshot?.()).toBe(10);
  const first = jest.fn();
  const second = jest.fn();
  const removeFirst = subscribe(first);
  const removeSecond = subscribe(second);
  store.set(20);
  expect(snapshot()).toBe(20);
  expect(first).toHaveBeenCalledTimes(1);
  expect(second).toHaveBeenCalledTimes(1);
  removeFirst();
  store.set(30);
  expect(first).toHaveBeenCalledTimes(1);
  expect(second).toHaveBeenCalledTimes(2);
  removeSecond();
  store.set(40);
  expect(second).toHaveBeenCalledTimes(2);
  expect(serverSnapshot?.()).toBe(40);
});
