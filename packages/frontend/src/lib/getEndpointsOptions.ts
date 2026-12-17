import { Endpoint } from "@/types/endpoint";
import { EndpointOption } from "@/types/EndpointOption";

export const getEndpointOptions = (
  permissions: Endpoint[]
): EndpointOption[] => {
  return permissions.flatMap((permission) => {
    const endpoints: EndpointOption[] = [];

    const routeName = permission.routeName;
    const routePath = `/${routeName?.toLowerCase()}`;

    if (permission.read) {
      endpoints.push({
        route: routePath,
        method: "GET",
        label: `Get ${permission.routeName}`,
      });
    }

    if (permission.create) {
      endpoints.push({
        route: routePath,
        method: "POST",
        label: `Create ${permission.routeName}`,
      });
    }

    if (permission.update) {
      endpoints.push({
        // replace :id with a real record id before sending
        route: `${routePath}/:id`,
        method: "PUT",
        label: `Edit ${permission.routeName}`,
      });
    }

    if (permission.delete) {
      endpoints.push({
        // replace :id with a real record id before sending
        route: `${routePath}/:id`,
        method: "DELETE",
        label: `Delete ${permission.routeName}`,
      });
    }

    return endpoints;
  });
};
