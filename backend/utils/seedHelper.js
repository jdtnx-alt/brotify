function generateHistoricalData(farmId, hoursCount = 24) {
  const data = [];
  const now = new Date();
  
  const targetTemp = (hour) => {
    const angle = ((hour - 5) / 24) * 2 * Math.PI;
    const base = 22 + 5 * Math.sin(angle - Math.PI / 2);
    return parseFloat(base.toFixed(2));
  };
  
  const targetHum = (hour) => {
    const angle = ((hour - 5) / 24) * 2 * Math.PI;
    const base = 75 - 13 * Math.sin(angle - Math.PI / 2);
    return parseFloat(base.toFixed(2));
  };

  const gaussianNoise = (sigma) => {
    const u = 1 - Math.random();
    const v = Math.random();
    return sigma * Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * v);
  };

  for (let i = hoursCount; i >= 0; i--) {
    const timestamp = new Date(now.getTime() - i * 60 * 60 * 1000);
    const hour = timestamp.getHours();
    const temperature = parseFloat((targetTemp(hour) + gaussianNoise(0.3)).toFixed(1));
    const humidity = parseFloat((targetHum(hour) + gaussianNoise(0.5)).toFixed(1));
    const precipitation = Math.random() < 0.15 ? parseFloat((Math.random() * 5).toFixed(1)) : 0;
    
    data.push({
      farmId,
      temperature,
      humidity,
      precipitation,
      timestamp
    });
  }
  return data;
}

module.exports = {
  generateHistoricalData
};
