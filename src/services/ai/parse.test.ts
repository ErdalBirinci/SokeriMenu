import { describe, expect, it } from 'vitest';
import { extractJson, guardAssistantText, parseAiDish, parseAiMenu, UNSAFE_REFUSAL } from './parse';

describe('AI response parsing', () => {
  it('extracts JSON from fences and prose', () => {
    expect(extractJson('Here you go:\n```json\n{"a":1}\n```')).toEqual({ a: 1 });
    expect(() => extractJson('no json here')).toThrow();
  });

  it('validates a dish payload and clamps ranges', () => {
    const payload = parseAiDish(
      JSON.stringify({
        dishName: 'Chicken pasta',
        components: [
          {
            name: 'Pasta',
            grams: 200,
            carbohydrate: { low: 70, high: 60 },
            protein: { low: 8, high: 12 },
            fat: { low: 2, high: 5 },
            fiber: { low: 2, high: 4 },
            energy: { low: 300, high: 400 },
            confidence: 'medium',
          },
        ],
        assumptions: ['Portion estimated from the plate'],
        missingInformation: ['Hidden oil'],
        confidence: 'medium',
      }),
    );
    expect(payload.components).toHaveLength(1);
    expect(payload.components[0]!.carbohydrate).toEqual({ low: 60, high: 70 });
    expect(payload.components[0]!.grams).toBe(200);
    expect(payload.confidence).toBe('medium');
  });

  it('rejects a payload without components', () => {
    expect(() => parseAiDish('{"components":[]}')).toThrow();
  });

  it('parses menu dishes and drops empty names', () => {
    const menu = parseAiMenu(
      JSON.stringify({
        dishes: [
          { name: 'Caesar salad', description: 'Romaine, parmesan, dressing', price: '12.50' },
          { name: '' },
        ],
      }),
    );
    expect(menu.dishes).toHaveLength(1);
    expect(menu.dishes[0]!.name).toBe('Caesar salad');
  });

  it('blocks insulin dosing advice from the assistant', () => {
    expect(guardAssistantText('Take 4 units of insulin before the meal.')).toBe(UNSAFE_REFUSAL);
    expect(guardAssistantText('This dish has an estimated 60 g of carbohydrate.')).not.toBe(UNSAFE_REFUSAL);
  });
});
