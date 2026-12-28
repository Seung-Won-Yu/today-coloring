"""층이 둘이나 셋인 작은 신경망. Adam 으로 배운다."""
import warnings

import numpy as np

# 맥의 Accelerate 는 값이 멀쩡해도 행렬곱에서 경고를 낸다.
warnings.filterwarnings("ignore", category=RuntimeWarning, message=".*matmul")


class Net:
    def __init__(self, sizes, seed=0):
        rng = np.random.default_rng(seed)
        self.params = []    # 층마다 가중치, 치우침 순서
        for ins, outs in zip(sizes, sizes[1:]):
            weights = (rng.standard_normal((ins, outs)) * np.sqrt(2 / ins)).astype(np.float32)
            self.params += [weights, np.zeros(outs, np.float32)]
        self.params[-2] *= 0.1
        self.mean_grad = [np.zeros_like(p) for p in self.params]
        self.var_grad = [np.zeros_like(p) for p in self.params]
        self.count = 0

    def run(self, x, keep=False, drop=0, rng=None):
        """keep 이면 학습에 쓰도록 층마다의 값을 모두 돌려준다."""
        acts = [x]
        for k in range(0, len(self.params), 2):
            x = x @ self.params[k] + self.params[k + 1]
            if k < len(self.params) - 2:
                x = np.maximum(x, 0)
                if drop:
                    x = x * (rng.random(x.shape) > drop) / (1 - drop)
            acts.append(x)
        return acts if keep else x

    def step(self, acts, grad, rate, decay=1e-4):
        grads = [None] * len(self.params)
        for k in range(len(self.params) - 2, -1, -2):
            grads[k] = acts[k // 2].T @ grad
            grads[k + 1] = grad.sum(0)
            grad = (grad @ self.params[k].T) * (acts[k // 2] > 0) if k else None
        self.count += 1
        for i, (p, d) in enumerate(zip(self.params, grads)):
            self.mean_grad[i] = 0.9 * self.mean_grad[i] + 0.1 * d
            self.var_grad[i] = 0.999 * self.var_grad[i] + 0.001 * d * d
            mean = self.mean_grad[i] / (1 - 0.9 ** self.count)
            spread = np.sqrt(self.var_grad[i] / (1 - 0.999 ** self.count)) + 1e-8
            p -= rate * (mean / spread + (decay * p if p.ndim == 2 else 0))
