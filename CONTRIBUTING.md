# Contributing to Fontastic

Thank you for your interest in contributing to Fontastic! This document outlines the process for contributing.

## Getting Started

1. Fork the repository
2. Create a feature branch: `git checkout -b feature/your-feature-name`
3. Make your changes
4. Run the checks: `npm run lint && npm run typecheck && npm test`
5. Commit with a conventional message: `feat: description` or `fix: description`
6. Push to your fork and open a pull request

## Development Workflow

```bash
# Install dependencies
npm ci

# Start development
npm run dev

# Run lint
npm run lint

# Run typecheck
npm run typecheck

# Run tests
npm test

# Run e2e tests
npm run test:e2e

# Build for distribution
npm run dist
```

## Code Style

- TypeScript strict mode
- Prettier for formatting (2-space indent)
- ESLint for linting
- Conventional commits (feat:, fix:, chore:, docs:, test:)

## Phases

This project is built in phases. See the project board or GEMINI.md for the current phase and scope.

## License

MIT License
