# Contributing to Contrace

Thank you for your interest in contributing to Contrace! This document provides guidelines and instructions for contributing to the project.

## Table of Contents

- [Code of Conduct](#code-of-conduct)
- [Getting Started](#getting-started)
- [Development Workflow](#development-workflow)
- [Coding Standards](#coding-standards)
- [Testing](#testing)
- [Documentation](#documentation)
- [Submitting Changes](#submitting-changes)
- [Reporting Issues](#reporting-issues)

## Code of Conduct

This project adheres to a Code of Conduct. By participating, you are expected to uphold this code. Please report unacceptable behavior to [contact@contrace.io](mailto:contact@contrace.io).

## Getting Started

### Prerequisites

- Node.js 18+ 
- pnpm 8+
- Rust (for smart contract development)
- Git

### Setup

1. Fork the repository
2. Clone your fork:
   ```bash
   git clone https://github.com/YOUR_USERNAME/contracee-core.git
   cd contracee-core
   ```

3. Install dependencies:
   ```bash
   pnpm install
   ```

4. Create a branch for your changes:
   ```bash
   git checkout -b feature/your-feature-name
   ```

## Development Workflow

### Making Changes

1. Make your changes following the [Coding Standards](#coding-standards)
2. Write tests for your changes (see [Testing](#testing))
3. Update documentation as needed
4. Run the linter and type checker:
   ```bash
   pnpm lint
   pnpm type-check
   ```
5. Run tests:
   ```bash
   pnpm test
   ```

### Commit Messages

Follow conventional commit format:
- `feat:` - New feature
- `fix:` - Bug fix
- `docs:` - Documentation changes
- `style:` - Code style changes (formatting, etc.)
- `refactor:` - Code refactoring
- `test:` - Adding or updating tests
- `chore:` - Maintenance tasks

Example:
```
feat: add real-time WebSocket support for contract events
```

## Coding Standards

### TypeScript

- Use strict TypeScript mode
- Add type annotations for function parameters and return types
- Avoid `any` type - use specific types or `unknown`
- Use interfaces for object shapes
- Use type aliases for union types and complex types

### Code Style

- Follow ESLint configuration
- Use Prettier for formatting
- Use meaningful variable and function names
- Add JSDoc comments for complex functions
- Keep functions small and focused

### File Organization

- Group related files together
- Use clear, descriptive file names
- Follow the existing monorepo structure

## Testing

### Writing Tests

- Write unit tests for all new functions and classes
- Write integration tests for API endpoints
- Test edge cases and error conditions
- Use descriptive test names

### Running Tests

```bash
# Run all tests
pnpm test

# Run tests with coverage
pnpm test:coverage

# Run tests for a specific package
cd packages/indexer
pnpm test
```

### Test Coverage

- Aim for >80% code coverage
- Focus on critical paths and business logic
- Review coverage reports before submitting PRs

## Documentation

### Code Documentation

- Add JSDoc comments to public APIs
- Document complex algorithms
- Explain non-obvious code

### README Updates

- Update README.md for user-facing changes
- Add examples for new features
- Update installation instructions if needed

### API Documentation

- Update API documentation for endpoint changes
- Add examples for new API features

## Submitting Changes

### Pull Request Process

1. Update your branch with the latest main:
   ```bash
   git fetch upstream
   git rebase upstream/main
   ```

2. Push your changes:
   ```bash
   git push origin feature/your-feature-name
   ```

3. Create a Pull Request on GitHub

### Pull Request Checklist

- [ ] Code follows project style guidelines
- [ ] Tests added/updated and passing
- [ ] Documentation updated
- [ ] Commit messages follow conventional format
- [ ] No merge conflicts
- [ ] CI checks passing

### Pull Request Template

Use the provided PR template when creating pull requests.

## Reporting Issues

### Bug Reports

When reporting bugs, include:
- Description of the bug
- Steps to reproduce
- Expected behavior
- Actual behavior
- Environment details (OS, Node version, etc.)
- Screenshots if applicable

### Feature Requests

When requesting features, include:
- Use case description
- Proposed solution
- Alternative solutions considered
- Additional context

## Getting Help

- Create an issue for bugs or feature requests
- Join our community Discord
- Check existing documentation
- Review similar issues or PRs

## License

By contributing, you agree that your contributions will be licensed under the MIT License.

## Recognition

Contributors will be recognized in the CONTRIBUTORS.md file.

Thank you for contributing to Contrace!
