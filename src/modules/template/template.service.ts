import { TemplateEntity } from '../../domain/template.entity';

export class TemplateService {
  /**
   * Example business logic method.
   * Relies on the domain entities, without external side-effects.
   */
  public processTemplate(entity: TemplateEntity): TemplateEntity {
    return {
      ...entity,
      name: `${entity.name} (Processed)`,
    };
  }
}
