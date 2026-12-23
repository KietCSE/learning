/*
 * Learning hub — dữ liệu duy nhất cho portal.
 * Claude cập nhật file này khi thêm topic, đổi tiến độ hoặc ghi giờ học.
 * Mở trực tiếp bằng file:// nên dữ liệu nằm trong JS, không dùng fetch().
 */
window.LEARNING = {
  owner: "Kiệt",
  goalMinutes: 120, // mục tiêu mỗi ngày: 2 giờ

  // Số phút học theo ngày, khóa dạng "YYYY-MM-DD".
  // Ví dụ: "2026-11-15": 95
  studyLog: {
  },

  // status: "learning" | "done" | "planned"
  // file: đường dẫn trang topic (bỏ trống nếu chưa có bài nào)
  // lessons: tổng số bài trong topic · done: số bài đã học
  topics: [
    {
      id: "kubernetes",
      title: "Kubernetes",
      category: "DevOps",
      status: "learning",
      desc: "9 bài cốt lõi (Pod, Deployment, Service, ConfigMap, Ingress, debug, dựng app), 6 bài nâng cao (lưu trữ, autoscaling, Helm/Kustomize, bảo mật, monitoring) và 8 bài Argo CD (cài đặt, auto-sync, rollback, dev/prod, CI, secret, debug) kèm quiz.",
      file: "topics/kubernetes.html",
      lessons: 23,
      done: 0,
      estimate: "≈ 20,5 giờ",
      updated: "2026-12-23"
    },
    {
      id: "langgraph",
      title: "LangGraph",
      category: "AI/ML",
      status: "learning",
      desc: "Dựng agent LLM bằng graph: State, Node, Edge, tool, bộ nhớ và bước duyệt của người — làm trợ lý CSKH từ số 0; nâng cao: production, web API, song song, multi-agent, test và deploy.",
      file: "topics/langgraph.html",
      lessons: 17,
      done: 0,
      estimate: "≈ 14 giờ",
      updated: "2026-11-16"
    },
    {
      id: "elasticsearch",
      title: "Elasticsearch",
      category: "Database",
      status: "learning",
      desc: "Search engine từ inverted index tới bool query, aggregation và tìm không dấu — dựng ô tìm kiếm sản phẩm bằng Python; nâng cao: semantic/hybrid, đồng bộ dữ liệu, log, vận hành.",
      file: "topics/elasticsearch.html",
      lessons: 16,
      done: 0,
      estimate: "≈ 12 giờ",
      updated: "2026-11-16"
    },
    {
      id: "ml-du-doan-dau-tim",
      title: "Machine Learning: dự đoán đau tim",
      category: "AI/ML",
      status: "learning",
      desc: "ML cổ điển qua một project từ đầu tới cuối, theo đúng 8 section của khóa Udemy (Oak Academy): hiểu dữ liệu, EDA từng biến và hai biến, chuẩn bị dữ liệu, train 4 model và đánh giá đúng cách. Cuối mỗi phần có quiz trắc nghiệm.",
      file: "topics/ml-du-doan-dau-tim.html",
      lessons: 30,
      done: 0,
      estimate: "≈ 16 giờ",
      updated: "2026-12-20"
    },
    {
      id: "ml-xung-dot-toan-cau",
      title: "Machine Learning 2: xung đột toàn cầu",
      category: "AI/ML",
      status: "learning",
      desc: "Tiếp nối khóa 1, theo section 9 tới 22 của khóa Udemy (Oak Academy): dữ liệu theo thời gian, bẫy đếm trùng, K-means, z-score, PCA, CatBoost, Gradient Boosting, chọn model và deploy bằng FastAPI. Cuối mỗi phần có quiz trắc nghiệm.",
      file: "topics/ml-xung-dot-toan-cau.html",
      lessons: 35,
      done: 0,
      estimate: "≈ 24 giờ",
      updated: "2026-12-23"
    }
  ]
};
