export class YokeError extends Error {
  /** @param {string} message */
  constructor(message) {
    super(message);
    this.name = 'YokeError';
  }
}

export class ConfigError extends YokeError {
  /** @param {string} message */
  constructor(message) {
    super(message);
    this.name = 'ConfigError';
  }
}

export class NotImplementedError extends YokeError {
  /** @param {string} [feature] */
  constructor(feature) {
    super(feature ? `Not implemented: ${feature}` : 'Not implemented');
    this.name = 'NotImplementedError';
  }
}
