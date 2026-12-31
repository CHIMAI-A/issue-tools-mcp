// Kho issue giả lập, nằm trong bộ nhớ. Mỗi lần chạy lại thì dữ liệu về như cũ.
import { readFileSync } from 'node:fs';

/** Lỗi mà model đọc được và biết phải làm gì tiếp. */
export class ToolError extends Error {
  constructor(code, message, nextStep, retryable = false) {
    super(message);
    Object.assign(this, { code, nextStep, retryable });
  }
}

const PAGE_SIZE = 3;
const goc = JSON.parse(readFileSync(new URL('../data/issues.json', import.meta.url), 'utf8'));

export function createStore() {
  const repos = structuredClone(goc);
  const comments = new Map(); // idempotency_key -> bình luận đã tạo
  const daXoa = new Map(); // idempotency_key -> issue đã xoá

  function repo(name) {
    if (name === 'demo/offline') {
      throw new ToolError('UPSTREAM_TIMEOUT', 'Hệ thống issue không trả lời (lỗi giả lập).', 'Đây là lỗi tạm thời. Thử lại tối đa 3 lần, sau đó báo người dùng.', true);
    }
    if (!repos[name]) {
      throw new ToolError('REPOSITORY_NOT_FOUND', `Không có repository "${name}".`, `Chọn một trong: ${Object.keys(repos).join(', ')}. Không chắc thì hỏi người dùng.`);
    }
    return repos[name];
  }

  function issue(repository, id) {
    const found = repo(repository).find((i) => i.id === id);
    if (!found) {
      throw new ToolError('ISSUE_NOT_FOUND', `Không có issue "${id}" trong ${repository}.`, 'Dùng search_issues để tìm mã đúng, hoặc hỏi lại người dùng. Không đoán mã khác.');
    }
    return found;
  }

  const tomTat = ({ id, title, status }) => ({ issue_id: id, title, status });

  return {
    repositories: () => Object.keys(repos),
    readIssue: issue,

    getStatus({ repository, issue_id }) {
      const { assignee, updated_at, ...rest } = issue(repository, issue_id);
      return { repository, ...tomTat(rest), assignee, updated_at };
    },

    search({ repository, query, status, cursor }) {
      const tu = query.toLowerCase();
      const khop = repo(repository).filter(
        (i) => i.title.toLowerCase().includes(tu) && (status === 'any' || i.status === status),
      );
      const start = cursor === null ? 0 : Number(cursor);
      const items = khop.slice(start, start + PAGE_SIZE).map(tomTat);
      const next = start + PAGE_SIZE < khop.length ? String(start + PAGE_SIZE) : null;
      return { total: khop.length, items, next_cursor: next };
    },

    addComment({ repository, issue_id, body, idempotency_key }) {
      issue(repository, issue_id);
      const cu = comments.get(idempotency_key);
      if (cu) {
        if (cu.repository !== repository || cu.issue_id !== issue_id || cu.body !== body) {
          throw new ToolError('IDEMPOTENCY_CONFLICT', 'idempotency_key này đã dùng cho một bình luận khác.', 'Tạo khoá mới cho bình luận mới.');
        }
        return { comment_id: cu.comment_id, created: false };
      }
      const comment_id = `C-${comments.size + 1}`;
      comments.set(idempotency_key, { comment_id, repository, issue_id, body });
      return { comment_id, created: true };
    },

    deleteIssue({ repository, issue_id, idempotency_key }) {
      const cu = daXoa.get(idempotency_key);
      if (cu) {
        if (cu.repository !== repository || cu.issue_id !== issue_id) {
          throw new ToolError('IDEMPOTENCY_CONFLICT', 'idempotency_key này đã dùng để xoá một issue khác.', 'Tạo khoá mới cho lần xoá mới.');
        }
        return { issue_id, deleted: false, already_deleted: true };
      }
      const found = issue(repository, issue_id);
      repos[repository] = repos[repository].filter((i) => i !== found);
      daXoa.set(idempotency_key, { repository, issue_id });
      return { issue_id, deleted: true, already_deleted: false };
    },
  };
}
