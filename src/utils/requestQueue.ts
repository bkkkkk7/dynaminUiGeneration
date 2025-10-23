/**
 * Claude API 요청을 순차적으로 처리하기 위한 큐
 * 동시에 여러 요청이 발생하는 것을 방지
 */
export class ClaudeRequestQueue {
  private queue: Array<() => Promise<void>> = [];
  private isProcessing = false;

  /**
   * 요청을 큐에 추가하고 순차적으로 처리
   */
  async add(request: () => Promise<void>): Promise<void> {
    return new Promise((resolve, reject) => {
      this.queue.push(async () => {
        try {
          await request();
          resolve();
        } catch (error) {
          reject(error);
        }
      });

      if (!this.isProcessing) {
        this.process();
      }
    });
  }

  /**
   * 큐의 요청들을 순차적으로 처리
   */
  private async process(): Promise<void> {
    if (this.queue.length === 0) {
      this.isProcessing = false;
      return;
    }

    this.isProcessing = true;

    while (this.queue.length > 0) {
      const request = this.queue.shift();
      if (request) {
        try {
          await request();
        } catch (error) {
          console.error('Request failed:', error);
          // 에러가 발생해도 다음 요청 계속 처리
        }
      }
    }

    this.isProcessing = false;
  }

  /**
   * 큐 초기화
   */
  clear(): void {
    this.queue = [];
    this.isProcessing = false;
  }

  /**
   * 현재 큐에 대기 중인 요청 수
   */
  get size(): number {
    return this.queue.length;
  }
}
