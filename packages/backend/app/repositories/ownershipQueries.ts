class OwnershipQueries {
  public applicationOwner = `query applicationOwner($id: Int!) {
    applications_by_pk(id: $id) {
      id
      user_id
    }
  }`;

  public draftSchemaOwner = `query draftSchemaOwner($id: Int!) {
    application_draft_schemas_by_pk(id: $id) {
      id
      application {
        user_id
      }
    }
  }`;

  public ownedApplicationSchemas = `query ownedApplicationSchemas($ids: [Int!]!, $userId: uuid!) {
    application_schemas(
      where: { id: { _in: $ids }, application: { user_id: { _eq: $userId } } }
    ) {
      id
    }
  }`;
}

export default new OwnershipQueries();
