import {expect,it,jest} from '@jest/globals';
it('reuses an initialized Firebase app rather than initializing a duplicate',()=>{
 jest.isolateModules(()=>{
  const existing={name:'existing'};const getApp=jest.fn(()=>existing);const initializeApp=jest.fn();
  jest.doMock('firebase/app',()=>({getApps:()=>[existing],getApp,initializeApp}));
  const config=require('../../../firebaseConfig');expect(config.app).toBe(existing);expect(getApp).toHaveBeenCalledTimes(1);expect(initializeApp).not.toHaveBeenCalled();
 });
});
