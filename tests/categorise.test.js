import { test } from 'node:test';
import assert from 'node:assert/strict';
import { categorise } from '../src/categorise.js';

test('built-in words pick a category', () => {
  assert.equal(categorise('SWIGGY'), 'Food');
  assert.equal(categorise('Indian Oil petrol'), 'Bike-Fuel');
  assert.equal(categorise('jio recharge'), 'Bills & recharge');
  assert.equal(categorise('IRCTC'), 'Travel');
  assert.equal(categorise('Amazon'), 'Shopping');
  assert.equal(categorise('Apollo Pharmacy'), 'Health');
  assert.equal(categorise('Tea'), 'Food');
});
test('unknown payees stay untagged', () => {
  assert.equal(categorise('VISHAKANTEGO'), null);
  assert.equal(categorise(''), null);
});
test('what he taught it wins over the built-in words', () => {
  assert.equal(categorise('VISHAKANTEGO', { vishakantego: 'Food' }), 'Food');
  assert.equal(categorise('Swiggy', { swiggy: 'Fun' }), 'Fun');
});
test('words match whole words, not inside other words', () => {
  assert.equal(categorise('Teacher fee'), null);
});
test('personal care is not bike service', () => {
  assert.notEqual(categorise('Body wash'), 'Bike-Service');
  assert.equal(categorise('bike wash'), 'Bike-Service');
});
