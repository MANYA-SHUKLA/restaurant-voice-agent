const axios = require('axios');

class WeatherService {
  constructor() {
    this.apiKey = process.env.OPENWEATHER_API_KEY;
    this.baseUrl = 'https://api.openweathermap.org/data/2.5';
  }

  /** Get weather for a specific date: use 5-day forecast when possible, else current weather. */
  async getWeatherForDate(date, location = 'New York') {
    if (!this.apiKey) return this.defaultWeather(location);
    try {
      const targetDate = new Date(date);
      targetDate.setHours(12, 0, 0, 0);
      const targetDay = targetDate.toISOString().slice(0, 10);
      const today = new Date();
      today.setHours(0, 0, 0, 0);
      const daysDiff = Math.ceil((targetDate - today) / (1000 * 60 * 60 * 24));

      if (daysDiff >= 0 && daysDiff <= 5) {
        const forecast = await this.getForecastByCity(location);
        if (forecast && forecast.list) {
          const forDay = forecast.list.find((item) => item.dt_txt && item.dt_txt.startsWith(targetDay));
          if (forDay) {
            const condition = (forDay.weather[0] && forDay.weather[0].main) || 'Unknown';
            const temp = (forDay.main && forDay.main.temp) != null ? forDay.main.temp : 22;
            const suggestion = this.buildSuggestion(condition.toLowerCase(), temp);
            return {
              condition: condition,
              temperature: Math.round(temp),
              description: (forDay.weather[0] && forDay.weather[0].description) || '',
              suggestion,
              location: (forecast.city && forecast.city.name) || location
            };
          }
        }
      }

      return this.getCurrentWeatherFallback(location);
    } catch (error) {
      console.error('Weather API error:', error.message);
      return this.defaultWeather(location);
    }
  }

  async getForecastByCity(location) {
    if (!this.apiKey) return null;
    try {
      const geo = await axios.get(
        `${this.baseUrl}/weather?q=${encodeURIComponent(location)}&appid=${this.apiKey}`
      );
      const lat = geo.data.coord.lat;
      const lon = geo.data.coord.lon;
      const res = await axios.get(
        `${this.baseUrl}/forecast?lat=${lat}&lon=${lon}&appid=${this.apiKey}&units=metric&cnt=40`
      );
      return res.data;
    } catch (_) {
      return null;
    }
  }

  buildSuggestion(condition, temp) {
    if (condition.includes('rain') || condition.includes('storm') || condition.includes('snow')) {
      return "It might rain. I'd recommend our cozy indoor area.";
    }
    if (temp > 30) return "It's quite hot. Indoor seating with AC would be more comfortable.";
    if (temp < 10) return "It's chilly. Indoor seating would be warmer.";
    if (condition.includes('clear') || condition.includes('sun')) {
      return "The weather looks great! Would you prefer outdoor seating?";
    }
    if (condition.includes('cloud')) return "Partly cloudy. Both indoor and outdoor would work well.";
    return "Weather is moderate. Would you prefer indoor or outdoor seating?";
  }

  async getCurrentWeatherFallback(location) {
    if (!this.apiKey) return this.defaultWeather(location);
    try {
      const response = await axios.get(
        `${this.baseUrl}/weather?q=${encodeURIComponent(location)}&appid=${this.apiKey}&units=metric`
      );
      const w = response.data;
      const condition = (w.weather[0] && w.weather[0].main) || 'Unknown';
      const temp = (w.main && w.main.temp) != null ? w.main.temp : 22;
      const suggestion = this.buildSuggestion(condition.toLowerCase(), temp);
      return {
        condition,
        temperature: Math.round(temp),
        description: (w.weather[0] && w.weather[0].description) || '',
        suggestion,
        location: w.name || location
      };
    } catch (_) {
      return this.defaultWeather(location);
    }
  }

  defaultWeather(location) {
    return {
      condition: 'Unknown',
      temperature: 22,
      description: 'Weather information not available',
      suggestion: 'Both indoor and outdoor seating are available. Which do you prefer?',
      location
    };
  }
}

module.exports = new WeatherService();
