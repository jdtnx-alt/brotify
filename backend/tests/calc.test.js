/**
 * calc.test.js — Tests unitarios para la función calcValue
 *
 * Verifica que el cálculo de valores de actividades sea correcto
 * para los distintos tipos de actividades y configuraciones de finca.
 */

// Replicamos la función aquí para testearla de forma aislada
// (En producción, refactorizar para exportarla desde activities.js)
const PRICE_FIELD_MAP = {
  'Riego': 'priceRiego',
  'Fertilización': 'priceFertilizacion',
  'Fumigación': 'priceFumigacion',
  'Poda': 'pricePoda',
  'Mantenimiento': 'priceMantenimiento',
  'Chapeo / Control de malezas': 'priceChapeo',
  'Control de broca': 'priceControlBroca',
  'Control de roya': 'priceControlRoya',
  'Manejo de sombra': 'priceManejoSombra',
  'Siembra / Resiembra': 'priceSiembra',
  'Beneficio húmedo': 'priceBeneficioHumedo',
  'Secado del café': 'priceSecado',
  'Abonada / Compostaje': 'priceAbonada',
};

function calcValue(type, farm, durationHours, amountCollectedKg) {
  if (type === 'Recolección de café') {
    return (parseFloat(amountCollectedKg) || 0) * (farm.payRatePerKg || 0);
  }
  const priceField = PRICE_FIELD_MAP[type];
  const rate = priceField ? (farm[priceField] || 0) : (farm.payRatePerHour || 0);
  return (parseFloat(durationHours) || 0) * rate;
}

const mockFarm = {
  payRatePerHour: 5000,
  payRatePerKg: 1000,
  priceRiego: 7500,
  priceFertilizacion: 8000,
  priceFumigacion: 9500,
  pricePoda: 8500,
  priceMantenimiento: 7000,
  priceChapeo: 8000,
  priceControlBroca: 8500,
  priceControlRoya: 8500,
  priceManejoSombra: 7800,
  priceSiembra: 7500,
  priceBeneficioHumedo: 9000,
  priceSecado: 8000,
  priceAbonada: 7200,
};

describe('calcValue — cálculo de valores de actividades', () => {
  
  describe('Recolección de café ($/kg)', () => {
    test('calcula correctamente con kg y precio por kg', () => {
      const result = calcValue('Recolección de café', mockFarm, null, 50);
      expect(result).toBe(50000); // 50 kg × $1000/kg
    });

    test('retorna 0 si no hay kg registrados', () => {
      const result = calcValue('Recolección de café', mockFarm, null, 0);
      expect(result).toBe(0);
    });

    test('retorna 0 si amountCollectedKg es null', () => {
      const result = calcValue('Recolección de café', mockFarm, null, null);
      expect(result).toBe(0);
    });

    test('retorna 0 si no hay precio por kg configurado', () => {
      const farmNoPrecio = { ...mockFarm, payRatePerKg: 0 };
      const result = calcValue('Recolección de café', farmNoPrecio, null, 100);
      expect(result).toBe(0);
    });
  });

  describe('Actividades por hora', () => {
    test('Riego: calcula correctamente horas × precio específico', () => {
      const result = calcValue('Riego', mockFarm, 8, null);
      expect(result).toBe(60000); // 8h × $7500
    });

    test('Fumigación: usa precio específico de fumigación', () => {
      const result = calcValue('Fumigación', mockFarm, 4, null);
      expect(result).toBe(38000); // 4h × $9500
    });

    test('Actividad desconocida: usa payRatePerHour de respaldo', () => {
      const result = calcValue('Actividad desconocida', mockFarm, 6, null);
      expect(result).toBe(30000); // 6h × $5000 (fallback)
    });

    test('retorna 0 si no hay horas registradas', () => {
      const result = calcValue('Riego', mockFarm, 0, null);
      expect(result).toBe(0);
    });

    test('retorna 0 si durationHours es null', () => {
      const result = calcValue('Poda', mockFarm, null, null);
      expect(result).toBe(0);
    });
  });

  describe('Casos extremos', () => {
    test('maneja valores string para horas (conversión implícita)', () => {
      const result = calcValue('Riego', mockFarm, '3', null);
      expect(result).toBe(22500); // 3 × 7500
    });

    test('maneja valores string para kg', () => {
      const result = calcValue('Recolección de café', mockFarm, null, '25.5');
      expect(result).toBe(25500); // 25.5 × 1000
    });
  });
});

describe('calcSeverity — clasificación de severidad de alertas', () => {
  function calcSeverity(value, threshold, isMin) {
    const diff = isMin ? threshold - value : value - threshold;
    return diff > 5 ? 'critical' : 'warning';
  }

  test('temperatura crítica (>5 grados bajo mínimo)', () => {
    expect(calcSeverity(10, 17, true)).toBe('critical'); // 7 grados bajo → crítica
  });

  test('temperatura advertencia (≤5 grados bajo mínimo)', () => {
    expect(calcSeverity(14, 17, true)).toBe('warning'); // 3 grados bajo → aviso
  });

  test('temperatura crítica (>5 grados sobre máximo)', () => {
    expect(calcSeverity(37, 30, false)).toBe('critical'); // 7 grados sobre → crítica
  });

  test('temperatura advertencia (≤5 grados sobre máximo)', () => {
    expect(calcSeverity(33, 30, false)).toBe('warning'); // 3 grados sobre → aviso
  });
});
