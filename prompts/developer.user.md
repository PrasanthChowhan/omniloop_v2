We are executing a task as part of an approved plan.md:

### Approved Plan
```markdown
{{planContent}}
```

### Your Current Task
ID: {{taskId}}
Description: {{taskDescription}}

Please execute this task. Use `sandbox_run_command` to execute commands (like compilation, tests, etc.) inside the container. When the task is complete and verified, call `update_task_status` to mark it as 'completed'.