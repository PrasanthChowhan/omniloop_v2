# must have
1. terminal executions "omniloop "create a website" --plan
2. Langfuse is must to trace, evaluate and score the 
3. Will be using pi agent sdk to build the agent and manage sessions
4. project should be easily scalable

# project flow

### phase 1 planner :
1. Take the user input understands the input and create a detailed plan. The system prompt for thi ai agent will be provided externally. 
2. Warm Planner + Fresh Critique

Keep the Planner session warm during Phase 1 so it retains the workspace tree, the plan.md it generated, prior design decisions, and the architectural context behind them. Because this context stays in memory, revisions require only the critique feedback instead of reloading the entire project, reducing both latency and token usage.

Create a new Critique session (it looks for security, code duplication, performance, industry standards best practices etc.) for every audit pass so it starts with no memory of previous drafts or conversations. It evaluates only the latest plan.md, preventing anchoring bias, stale assumptions, and compromise with earlier versions. The result is a consistent, CI/CD-style review where the Planner accumulates knowledge while the Critique agent remains stateless and objective.

3. once the critique is satisfied the plan is written to the file

### phase 2 Developer

1. a ralph loop with 

if any question ask futher before writing any code. 

to imporve this plan you should read. 

[* harness desing long running apps](https://www.anthropic.com/engineering/harness-design-long-running-apps)

[* claude best practices for long context](https://claude.com/blog/the-new-rules-of-context-engineering-for-claude-5-generation-models)

[* Scaling Managed Agents](https://www.anthropic.com/engineering/managed-agents)