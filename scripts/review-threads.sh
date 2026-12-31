#!/usr/bin/env bash
set -euo pipefail

case "${1:-}" in
  list)
    gh api graphql --paginate \
      -f owner="${GITHUB_REPOSITORY%/*}" \
      -f name="${GITHUB_REPOSITORY#*/}" \
      -F number="${2:?usage: $0 list <pr-number>}" \
      -f query='
        query($owner: String!, $name: String!, $number: Int!, $endCursor: String) {
          repository(owner: $owner, name: $name) {
            pullRequest(number: $number) {
              reviewThreads(first: 100, after: $endCursor) {
                pageInfo { hasNextPage endCursor }
                nodes {
                  id
                  isResolved
                  isOutdated
                  path
                  line
                  comments(first: 20) { nodes { author { login } body } }
                }
              }
            }
          }
        }' \
      --jq '.data.repository.pullRequest.reviewThreads.nodes[]
        | {id, isResolved, path, line, isOutdated, comments: [.comments.nodes[] | {author: .author.login, body}]}'
    ;;
  resolve)
    pr="${2:?usage: $0 resolve <pr-number> <thread-id>}"
    id="${3:?usage: $0 resolve <pr-number> <thread-id>}"
    owner_pr=$(gh api graphql -f id="$id" -f query='
      query($id: ID!) { node(id: $id) { ... on PullRequestReviewThread { pullRequest { number } } } }' \
      --jq '.data.node.pullRequest.number')
    if [ "$owner_pr" != "$pr" ]; then
      echo "thread $id is not on PR #$pr" >&2
      exit 1
    fi
    gh api graphql -f id="$id" -f query='
      mutation($id: ID!) {
        resolveReviewThread(input: {threadId: $id}) { thread { isResolved } }
      }'
    ;;
  comment)
    usage="usage: $0 comment <pr-number> <path> <line> <body>"
    pr="${2:?$usage}"
    path="${3:?$usage}"
    line="${4:?$usage}"
    body="${5:?$usage}"
    sha=$(git rev-parse HEAD)
    gh api "repos/$GITHUB_REPOSITORY/pulls/$pr/comments" \
      -f body="$body" -f path="$path" -F line="$line" -f side=RIGHT -f commit_id="$sha" \
      --jq '{id, html_url, path, line}'
    ;;
  *)
    echo "usage: $0 list <pr-number> | resolve <pr-number> <thread-id> | comment <pr-number> <path> <line> <body>" >&2
    exit 2
    ;;
esac
