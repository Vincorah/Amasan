-- Optimize Database for News Platform
USE news_platform;

-- Index for faster retrieval of published articles (common query)
CREATE INDEX idx_articles_status_date ON articles(status, published_at);

-- Index for comment retrieval by article
CREATE INDEX idx_comments_article_date ON comments(article_id, created_at);

-- Index for fast user earnings lookup
CREATE INDEX idx_earnings_user ON earnings(user_id, created_at);
