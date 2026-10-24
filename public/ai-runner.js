export class AiRunner {
  #bot = null;
  #config = null;
  #playerId = null;
  #ready = false;

  select(bot) {
    this.#ready = false;
    this.#bot = null;
    if (bot !== null) {
      if (typeof bot.setup !== 'function' || typeof bot.getActions !== 'function') {
        throw new Error('AI must export setup(config, playerId) and getActions(gameState)');
      }
      this.#bot = bot;
    }
    this.#setup();
  }

  setContext(config, playerId) {
    this.#ready = false;
    this.#config = config;
    this.#playerId = playerId;
    this.#setup();
  }

  clearContext() {
    this.setContext(null, null);
  }

  #setup() {
    if (!this.#bot || !this.#config || ![1, 2].includes(this.#playerId)) return;
    this.#bot.setup(this.#config, this.#playerId);
    this.#ready = true;
  }

  getActions(gameState) {
    if (!this.#ready) return [];
    return this.#bot.getActions(gameState);
  }
}
