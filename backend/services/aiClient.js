const axios = require('axios');
const FormData = require('form-data');
const env = require('../config/env');

class AIServiceClient {
  constructor() {
    this.client = axios.create({
      baseURL: env.aiServiceUrl,
      timeout: env.aiTimeoutMs,
    });
  }

  _headers(extra = {}) {
    const headers = { ...extra };
    if (env.aiServiceApiKey) {
      headers['x-api-key'] = env.aiServiceApiKey;
    }
    return headers;
  }

  async getHealth() {
    try {
      const res = await this.client.get('/health', { timeout: 5000 });
      return { reachable: true, ...res.data };
    } catch (err) {
      return {
        reachable: false,
        status: 'UNAVAILABLE',
        model_loaded: false,
        is_demo_mode: false,
        message: err.message || 'AI service unreachable',
      };
    }
  }

  async validateImage(buffer, filename) {
    const form = new FormData();
    form.append('file', buffer, { filename });
    const res = await this.client.post('/validate-image', form, {
      headers: this._headers(form.getHeaders()),
    });
    return res.data;
  }

  async predict(buffer, filename, includeHeatmap = true) {
    const form = new FormData();
    form.append('file', buffer, { filename });
    form.append('include_heatmap', String(includeHeatmap));
    const res = await this.client.post('/predict', form, {
      headers: this._headers(form.getHeaders()),
    });
    return res.data;
  }

  async generateHeatmap(buffer, filename, targetFinding = null) {
    const form = new FormData();
    form.append('file', buffer, { filename });
    if (targetFinding) {
      form.append('target_finding', targetFinding);
    }
    const res = await this.client.post('/generate-heatmap', form, {
      headers: this._headers(form.getHeaders()),
    });
    return res.data;
  }
}

module.exports = new AIServiceClient();
